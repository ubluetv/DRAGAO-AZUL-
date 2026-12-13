import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  FolderOpen,
  Monitor,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface BluewhitePortal3DProps {
  onEnterWorkspace: () => void;
  onOpenFolderFromPortal: () => void;
  onOpenPCInstaller: () => void;
}

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function playWelcomeChime(muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.06, now + idx * 0.08 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.75);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.8);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Ignore audio context block if not triggered by direct gesture
  }
}

export function BluewhitePortal3D({
  onEnterWorkspace,
  onOpenFolderFromPortal,
  onOpenPCInstaller,
}: BluewhitePortal3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [distanceMeters, setDistanceMeters] = useState<number>(13);
  const [nearDoor, setNearDoor] = useState(false);
  const [doorOpened, setDoorOpened] = useState(false);
  const [enteredBluewhite, setEnteredBluewhite] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Mutable refs so animation loop never restarts when React HUD updates
  const keysRef = useRef<Record<string, boolean>>({});
  const virtualMoveRef = useRef<{ forward: number; strafe: number }>({ forward: 0, strafe: 0 });
  const doorTriggeredRef = useRef(false);
  const enteredRef = useRef(false);
  const mutedRef = useRef(muted);
  const resetActionRef = useRef<(() => void) | null>(null);
  const triggerEnterRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software-WebGL Probe
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL indisponível neste dispositivo. Você ainda pode entrar no Workspace.');
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('Contexto 3D pausado temporariamente.');
    };
    const handleContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // 2. Scene, Camera, Fog & Studio Environment
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdbeafe);
    scene.fog = new THREE.FogExp2(0xe0f2fe, 0.014);

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 240);
    const playerPos = new THREE.Vector3(0, 2.05, 13.5);
    let yaw = 0;
    let pitch = 0.04;
    let targetYaw = 0;
    let targetPitch = 0.04;
    let walkPhase = 0;
    let doorOpenProgress = 0;
    let enterSequenceActive = false;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // 3. Sky Dome (Procedural Sky Gradient Shader)
    const skyGeo = new THREE.SphereGeometry(140, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x0284c7) },
        midColor: { value: new THREE.Color(0x7dd3fc) },
        bottomColor: { value: new THREE.Color(0xf8fbff) },
        sunDir: { value: new THREE.Vector3(0.35, 0.52, -0.78).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(bottomColor, midColor, smoothstep(0.38, 0.62, h));
          col = mix(col, topColor, smoothstep(0.60, 0.96, h));
          float sunGlow = pow(max(dot(dir, sunDir), 0.0), 22.0);
          col += vec3(1.0, 0.97, 0.88) * sunGlow * 0.45;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // 4. Three-Point + Outdoor Sky Lighting
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x93c5fd, 1.05);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff7e6, 1.65);
    sunLight.position.set(16, 24, 14);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 70;
    sunLight.shadow.camera.left = -16;
    sunLight.shadow.camera.right = 16;
    sunLight.shadow.camera.top = 16;
    sunLight.shadow.camera.bottom = -16;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.8);
    rimLight.position.set(-14, 10, -16);
    scene.add(rimLight);

    // 5. Distant Atmospheric Sky Clouds (InstancedMesh)
    const puffGeo = new THREE.SphereGeometry(1, 18, 14);
    const instCloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.02,
    });
    const CLOUD_PUFFS = 48;
    const skyClouds = new THREE.InstancedMesh(puffGeo, instCloudMat, CLOUD_PUFFS);
    const cloudDriftData: Array<{
      baseX: number;
      y: number;
      z: number;
      sx: number;
      sy: number;
      sz: number;
      speed: number;
    }> = [];

    for (let i = 0; i < CLOUD_PUFFS; i++) {
      const angle = (i / CLOUD_PUFFS) * Math.PI * 2 + (i % 3) * 0.25;
      const radius = 26 + (i % 5) * 9;
      const y = -4 + (i % 7) * 2.4;
      const sx = 2.6 + (i % 4) * 1.1;
      const sy = 1.4 + (i % 3) * 0.45;
      const sz = 2.2 + (i % 5) * 0.7;
      const bx = Math.cos(angle) * radius;
      const bz = Math.sin(angle) * radius - 8;

      cloudDriftData.push({
        baseX: bx,
        y,
        z: bz,
        sx,
        sy,
        sz,
        speed: 0.25 + (i % 4) * 0.08,
      });

      _dummy.position.set(bx, y, bz);
      _dummy.scale.set(sx, sy, sz);
      _dummy.updateMatrix();
      skyClouds.setMatrixAt(i, _dummy.matrix);

      const shade = 0.94 + (i % 3) * 0.025;
      _color.setRGB(shade, Math.min(1, shade + 0.02), 1.0);
      skyClouds.setColorAt(i, _color);
    }
    skyClouds.instanceMatrix.needsUpdate = true;
    if (skyClouds.instanceColor) skyClouds.instanceColor.needsUpdate = true;
    skyClouds.computeBoundingSphere();
    scene.add(skyClouds);

    // 6. Hero 3D Central Cloud Platform (Composite Group of 12 sculpted parts)
    const cloudIsland = new THREE.Group();
    const cloudMainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.02,
    });
    const cloudWarmMat = new THREE.MeshStandardMaterial({
      color: 0xf0f9ff,
      roughness: 0.72,
      metalness: 0.04,
    });
    const terraceStoneMat = new THREE.MeshStandardMaterial({
      color: 0xe2eefc,
      roughness: 0.45,
      metalness: 0.15,
    });

    const heroPuffs: Array<[number, number, number, number, number, number, boolean]> = [
      [0, -1.25, 0.4, 6.2, 1.8, 6.4, false],
      [-3.8, -1.55, 0.8, 3.4, 1.5, 3.6, true],
      [3.9, -1.5, 0.7, 3.5, 1.55, 3.5, true],
      [-2.2, -1.65, 3.6, 3.2, 1.4, 3.2, false],
      [2.3, -1.6, 3.5, 3.1, 1.45, 3.1, true],
      [0, -1.5, 6.2, 3.3, 1.35, 3.4, false],
      [0, -1.6, 9.6, 2.9, 1.2, 3.3, true],
      [0, -1.7, 13.0, 2.7, 1.1, 2.9, false],
      [-2.8, -1.6, -2.9, 3.6, 1.55, 3.4, true],
      [2.9, -1.55, -2.8, 3.5, 1.5, 3.5, false],
      [0, -1.5, -4.4, 4.0, 1.7, 3.6, true],
    ];

    heroPuffs.forEach(([px, py, pz, sx, sy, sz, alt]) => {
      const m = new THREE.Mesh(puffGeo, alt ? cloudWarmMat : cloudMainMat);
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      m.receiveShadow = true;
      m.castShadow = true;
      cloudIsland.add(m);
    });

    // Cloud walkway & sky terrace at Y = 0 so the Door sits flush on top of the cloud
    const walkwayGeo = new THREE.BoxGeometry(3.8, 0.28, 15.8);
    const walkway = new THREE.Mesh(walkwayGeo, terraceStoneMat);
    walkway.position.set(0, -0.14, 6.4);
    walkway.receiveShadow = true;
    cloudIsland.add(walkway);

    // Subtle luminous walkway guide strips
    const guideStripGeo = new THREE.BoxGeometry(0.12, 0.04, 14.5);
    const guideStripMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.7,
      roughness: 0.25,
      metalness: 0.6,
    });
    const leftStrip = new THREE.Mesh(guideStripGeo, guideStripMat);
    leftStrip.position.set(-1.65, 0.02, 6.4);
    const rightStrip = new THREE.Mesh(guideStripGeo, guideStripMat);
    rightStrip.position.set(1.65, 0.02, 6.4);
    cloudIsland.add(leftStrip, rightStrip);

    scene.add(cloudIsland);

    // 7. Hero 3D Portal Door Perched on Top of the Cloud (Composite 10-part Group)
    const portalGroup = new THREE.Group();
    portalGroup.position.set(0, 0, 0);

    const marbleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.12,
    });
    const cobaltTrimMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.24,
      metalness: 0.65,
    });
    const doorWoodMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.34,
      metalness: 0.2,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.18,
      metalness: 0.92,
    });
    const portalGlowMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });

    // Threshold steps (grounded at Y = 0)
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 2.4), marbleMat);
    step1.position.set(0, 0.11, 0);
    step1.receiveShadow = true;
    step1.castShadow = true;
    portalGroup.add(step1);

    const step2 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 1.7), cobaltTrimMat);
    step2.position.set(0, 0.33, 0);
    step2.receiveShadow = true;
    portalGroup.add(step2);

    // Twin Columns
    const colGeo = new THREE.CylinderGeometry(0.28, 0.32, 3.8, 20);
    const leftCol = new THREE.Mesh(colGeo, marbleMat);
    leftCol.position.set(-1.65, 2.34, 0);
    leftCol.castShadow = true;
    const rightCol = new THREE.Mesh(colGeo, marbleMat);
    rightCol.position.set(1.65, 2.34, 0);
    rightCol.castShadow = true;
    portalGroup.add(leftCol, rightCol);

    // Column Capitals
    const capGeo = new THREE.BoxGeometry(0.84, 0.28, 0.84);
    const leftCap = new THREE.Mesh(capGeo, cobaltTrimMat);
    leftCap.position.set(-1.65, 4.3, 0);
    const rightCap = new THREE.Mesh(capGeo, cobaltTrimMat);
    rightCap.position.set(1.65, 4.3, 0);
    portalGroup.add(leftCap, rightCap);

    // Beveled Arch Crown (ExtrudeGeometry)
    const archShape = new THREE.Shape();
    archShape.absarc(0, 0, 2.05, 0, Math.PI, false);
    archShape.absarc(0, 0, 1.48, Math.PI, 0, true);
    const archGeo = new THREE.ExtrudeGeometry(archShape, {
      depth: 0.62,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 3,
      curveSegments: 24,
    });
    archGeo.center();
    const archMesh = new THREE.Mesh(archGeo, marbleMat);
    archMesh.position.set(0, 5.12, 0);
    archMesh.castShadow = true;
    portalGroup.add(archMesh);

    // Portal Energy Veil inside doorway
    const veilGeo = new THREE.PlaneGeometry(2.8, 3.9);
    const portalVeil = new THREE.Mesh(veilGeo, portalGlowMat);
    portalVeil.position.set(0, 2.38, -0.18);
    portalGroup.add(portalVeil);

    // Articulated Double Doors (Hinged at outer jambs)
    const leftDoorPivot = new THREE.Group();
    leftDoorPivot.position.set(-1.32, 0.44, 0.05);
    const leftPanel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.8, 0.14), doorWoodMat);
    leftPanel.position.set(0.65, 1.9, 0);
    leftPanel.castShadow = true;
    const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(1.06, 3.4, 0.18), cobaltTrimMat);
    leftTrim.position.set(0.65, 1.9, 0);
    const leftHandle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), brassMat);
    leftHandle.position.set(1.12, 1.75, 0.14);
    leftDoorPivot.add(leftPanel, leftTrim, leftHandle);

    const rightDoorPivot = new THREE.Group();
    rightDoorPivot.position.set(1.32, 0.44, 0.05);
    const rightPanel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.8, 0.14), doorWoodMat);
    rightPanel.position.set(-0.65, 1.9, 0);
    rightPanel.castShadow = true;
    const rightTrim = new THREE.Mesh(new THREE.BoxGeometry(1.06, 3.4, 0.18), cobaltTrimMat);
    rightTrim.position.set(-0.65, 1.9, 0);
    const rightHandle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), brassMat);
    rightHandle.position.set(-1.12, 1.75, 0.14);
    rightDoorPivot.add(rightPanel, rightTrim, rightHandle);

    portalGroup.add(leftDoorPivot, rightDoorPivot);

    // Sanctuary interior light
    const portalLight = new THREE.PointLight(0x38bdf8, 2.5, 14, 1.6);
    portalLight.position.set(0, 2.5, -0.8);
    portalGroup.add(portalLight);

    scene.add(portalGroup);

    // 8. Pointer Drag Look + Keyboard Game Movement
    let dragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      targetYaw -= dx * 0.0045;
      targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.0035, -0.45, 0.55);
    };

    const onPointerUp = () => {
      dragging = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if ((e.code === 'KeyE' || e.code === 'Enter') && !enteredRef.current) {
        triggerEnterRef.current?.();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const triggerDoorEntry = () => {
      if (!doorTriggeredRef.current) {
        doorTriggeredRef.current = true;
        setDoorOpened(true);
        playWelcomeChime(mutedRef.current);
      }
      enterSequenceActive = true;
    };
    triggerEnterRef.current = triggerDoorEntry;

    resetActionRef.current = () => {
      playerPos.set(0, 2.05, 13.5);
      yaw = 0;
      pitch = 0.04;
      targetYaw = 0;
      targetPitch = 0.04;
      doorOpenProgress = 0;
      enterSequenceActive = false;
      doorTriggeredRef.current = false;
      enteredRef.current = false;
      setDoorOpened(false);
      setEnteredBluewhite(false);
      setNearDoor(false);
      setDistanceMeters(13.5);
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 9. Game Animation Loop (with Software-WebGL afterDraw pacing)
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let lastHudSync = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();

      // Animate drifting distant sky clouds
      for (let i = 0; i < CLOUD_PUFFS; i++) {
        const d = cloudDriftData[i];
        const xOffset = Math.sin(elapsed * 0.08 * d.speed + i) * 3.5;
        const yBob = Math.sin(elapsed * 0.35 + i * 0.7) * 0.18;
        _dummy.position.set(d.baseX + xOffset, d.y + yBob, d.z);
        _dummy.scale.set(d.sx, d.sy, d.sz);
        _dummy.updateMatrix();
        skyClouds.setMatrixAt(i, _dummy.matrix);
      }
      skyClouds.instanceMatrix.needsUpdate = true;

      // Subtle floating motion for central cloud island & portal
      const cloudBob = Math.sin(elapsed * 0.75) * 0.06;
      cloudIsland.position.y = cloudBob;
      portalGroup.position.y = cloudBob;

      // Player Movement (Keyboard + Touch Dock)
      const k = keysRef.current;
      let moveFwd = virtualMoveRef.current.forward;
      let moveStrafe = virtualMoveRef.current.strafe;
      if (k.KeyW || k.ArrowUp) moveFwd += 1;
      if (k.KeyS || k.ArrowDown) moveFwd -= 1;
      if (k.KeyD || k.ArrowRight) moveStrafe += 1;
      if (k.KeyA || k.ArrowLeft) moveStrafe -= 1;

      if (enterSequenceActive && !enteredRef.current) {
        // Guide player smoothly through the door threshold
        playerPos.x = THREE.MathUtils.damp(playerPos.x, 0, 4.5, delta);
        playerPos.z = THREE.MathUtils.damp(playerPos.z, -1.6, 2.4, delta);
        targetYaw = THREE.MathUtils.damp(targetYaw, 0, 5, delta);
        targetPitch = THREE.MathUtils.damp(targetPitch, 0.06, 5, delta);
        if (playerPos.z <= -0.5) {
          enteredRef.current = true;
          setEnteredBluewhite(true);
        }
      } else if (!enteredRef.current) {
        const moveSpeed = 6.2;
        _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
        _right.crossVectors(_forward, _up).normalize();

        if (moveFwd !== 0 || moveStrafe !== 0) {
          playerPos.addScaledVector(_forward, moveFwd * moveSpeed * delta);
          playerPos.addScaledVector(_right, moveStrafe * moveSpeed * delta);
          walkPhase += delta * 9.5;
        }
        playerPos.x = THREE.MathUtils.clamp(playerPos.x, -4.5, 4.5);
        playerPos.z = THREE.MathUtils.clamp(playerPos.z, -1.4, 15.2);
      }

      // Check proximity to the Cloud Door
      const dist = Math.max(0, playerPos.z - 0.1);
      const isClose = dist <= 4.5;
      if (dist <= 2.4 && !doorTriggeredRef.current) {
        doorTriggeredRef.current = true;
        setDoorOpened(true);
        playWelcomeChime(mutedRef.current);
      }
      if (playerPos.z <= -0.15 && !enteredRef.current) {
        enteredRef.current = true;
        setEnteredBluewhite(true);
      }

      // Smooth Door Swing & Portal Glow
      const doorTarget = doorTriggeredRef.current ? 1 : isClose ? 0.35 : 0;
      doorOpenProgress = THREE.MathUtils.damp(doorOpenProgress, doorTarget, 4.5, delta);
      leftDoorPivot.rotation.y = -doorOpenProgress * 1.48;
      rightDoorPivot.rotation.y = doorOpenProgress * 1.48;
      portalGlowMat.opacity = 0.55 + Math.sin(elapsed * 2.6) * 0.12 + doorOpenProgress * 0.25;
      portalLight.intensity = 2.0 + doorOpenProgress * 4.0;

      // Smooth Camera Damping
      yaw = THREE.MathUtils.damp(yaw, targetYaw, 10, delta);
      pitch = THREE.MathUtils.damp(pitch, targetPitch, 10, delta);
      const bobOffset = moveFwd !== 0 || moveStrafe !== 0 ? Math.sin(walkPhase) * 0.045 : 0;

      camera.position.set(playerPos.x, playerPos.y + cloudBob + bobOffset, playerPos.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;

      if (elapsed - lastHudSync > 0.1) {
        lastHudSync = elapsed;
        setDistanceMeters(Number(dist.toFixed(1)));
        setNearDoor(isClose);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      skyGeo.dispose();
      skyMat.dispose();
      puffGeo.dispose();
      instCloudMat.dispose();
      cloudMainMat.dispose();
      cloudWarmMat.dispose();
      terraceStoneMat.dispose();
      walkwayGeo.dispose();
      guideStripGeo.dispose();
      guideStripMat.dispose();
      colGeo.dispose();
      capGeo.dispose();
      archGeo.dispose();
      veilGeo.dispose();
      marbleMat.dispose();
      cobaltTrimMat.dispose();
      doorWoodMat.dispose();
      brassMat.dispose();
      portalGlowMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  const holdVirtualMove = (forward: number, strafe: number) => {
    virtualMoveRef.current = { forward, strafe };
  };
  const stopVirtualMove = () => {
    virtualMoveRef.current = { forward: 0, strafe: 0 };
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-sky-100 select-none">
      {/* Isolated WebGL Container (no backdrop-blur over WebGL) */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-sky-50 p-6">
          <div className="max-w-md rounded-2xl border border-sky-200 bg-white p-6 text-center space-y-4">
            <h1 className="text-xl font-display font-bold text-slate-900">
              Bem vindo ao Bluewhite
            </h1>
            <p className="text-sm text-slate-600">{webglError}</p>
            <button
              type="button"
              onClick={onEnterWorkspace}
              className="px-5 py-2.5 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
            >
              Entrar no Workspace
            </button>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Brand + Top-Right Direct Actions */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 z-10 flex items-center justify-between gap-4">
        <div className="pointer-events-auto rounded-xl border border-sky-900/10 bg-white/90 px-4 py-2 text-slate-900 shadow-sm">
          <p className="text-sm font-display font-bold tracking-tight">
            DRAGÃO AZUL - BLUE · Bluewhite
          </p>
          <p className="text-[11px] font-mono tabular-nums text-sky-700">
            Caminhe até a Porta sobre a Nuvem ({distanceMeters.toFixed(1)} m)
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenPCInstaller}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-sky-900/15 bg-white/90 text-slate-800 hover:bg-white shadow-sm"
          >
            <Monitor className="w-3.5 h-3.5 text-sky-600" />
            Instalar Windows / PC
          </button>

          <button
            type="button"
            onClick={onEnterWorkspace}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-700 text-white shadow-sm"
          >
            Ir para o Workspace
          </button>
        </div>
      </div>

      {/* Prompt when approaching the Cloud Door */}
      {nearDoor && !enteredBluewhite && (
        <div className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 z-10">
          <button
            type="button"
            onClick={() => triggerEnterRef.current?.()}
            className="pointer-events-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium shadow-md"
          >
            <DoorOpen className="w-4 h-4" />
            {doorOpened ? 'Atravessando a Porta...' : 'Abrir Porta e Entrar (Tecla E)'}
          </button>
        </div>
      )}

      {/* Welcome Modal triggered upon entering the Portal Door */}
      {enteredBluewhite && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-sky-950/35 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-sky-200 bg-white p-7 text-center space-y-5 shadow-xl">
            <p className="text-xs font-mono text-sky-700">
              Portal da Nuvem 3D · DRAGÃO AZUL - BLUE
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
              Bem vindo ao Bluewhite
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Você atravessou a porta nas nuvens. Comece com o projeto 3D Bluewhite, abra uma pasta do seu computador para continuar evoluindo seu código com os 4 Pioneiros ou instale o Setup para Windows.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onEnterWorkspace}
                className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium rounded-lg bg-sky-600 hover:bg-sky-700 text-white"
              >
                Entrar no Workspace
              </button>

              <button
                type="button"
                onClick={onOpenFolderFromPortal}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100"
              >
                <FolderOpen className="w-4 h-4 text-sky-600" />
                Abrir Pasta do Projeto
              </button>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-center gap-4 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => resetActionRef.current?.()}
                className="inline-flex items-center gap-1 hover:text-sky-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Explorar céu novamente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (Zero Center Occlusion) */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[94vw]">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg border border-sky-900/15 bg-white/92 text-[11px] font-medium text-slate-700 shadow-sm"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed ? 'Mostrar controles' : 'Ocultar controles'}
        </button>

        {!dockCollapsed && (
          <div className="rounded-2xl border border-sky-900/15 bg-white/92 px-4 py-2.5 text-slate-800 shadow-md flex flex-wrap items-center justify-center gap-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Mover para esquerda"
                onPointerDown={() => holdVirtualMove(0, -1)}
                onPointerUp={stopVirtualMove}
                onPointerLeave={stopVirtualMove}
                className="p-2 rounded-lg border border-slate-200 hover:bg-sky-50 active:bg-sky-100"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Avançar em direção à porta"
                onPointerDown={() => holdVirtualMove(1, 0)}
                onPointerUp={stopVirtualMove}
                onPointerLeave={stopVirtualMove}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-sky-600 text-white text-xs font-medium hover:bg-sky-700"
              >
                <ArrowUp className="w-4 h-4" />
                Avançar
              </button>
              <button
                type="button"
                aria-label="Recuar"
                onPointerDown={() => holdVirtualMove(-1, 0)}
                onPointerUp={stopVirtualMove}
                onPointerLeave={stopVirtualMove}
                className="p-2 rounded-lg border border-slate-200 hover:bg-sky-50 active:bg-sky-100"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Mover para direita"
                onPointerDown={() => holdVirtualMove(0, 1)}
                onPointerUp={stopVirtualMove}
                onPointerLeave={stopVirtualMove}
                className="p-2 rounded-lg border border-slate-200 hover:bg-sky-50 active:bg-sky-100"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <span className="text-[11px] text-slate-500 hidden sm:inline">
              WASD / Setas para andar · Arraste a tela para olhar
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => triggerEnterRef.current?.()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-300 bg-sky-50 text-sky-900 text-xs font-medium hover:bg-sky-100"
              >
                <DoorOpen className="w-3.5 h-3.5 text-sky-600" />
                Entrar na Porta
              </button>

              <button
                type="button"
                onClick={() => resetActionRef.current?.()}
                title="Reiniciar posição"
                aria-label="Reiniciar posição"
                className="p-2 rounded-lg border border-slate-200 hover:bg-sky-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                title={muted ? 'Ativar som' : 'Silenciar som'}
                aria-label={muted ? 'Ativar som' : 'Silenciar som'}
                className="p-2 rounded-lg border border-slate-200 hover:bg-sky-50"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
