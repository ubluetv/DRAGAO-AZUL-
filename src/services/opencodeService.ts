import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
  onSnapshot,
} from 'firebase/firestore';
import { type User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  CommentEntry,
  DeveloperProfile,
  Discussion,
  DiscussionCategory,
  IssueLabel,
  IssueStatus,
  MemberRole,
  Project,
  ProjectDifficulty,
  ProjectFile,
  ProjectIssue,
  ProjectLanguage,
  ProjectLicense,
  ProjectMember,
  ProjectVisibility,
  PullRequest,
} from '../types/opencode';

const DEFAULT_AVATARS = [
  '/src/assets/images/avatar_dev_one_1797009338827.jpg',
  '/src/assets/images/avatar_dev_two_1797009339362.jpg',
  '/src/assets/images/avatar_dev_three_1797009338956.jpg',
];

function sanitizeId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 60) || 'item';
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${sanitizeId(prefix)}-${Date.now().toString(36)}-${rand}`.slice(0, 120);
}

export function sanitizeHandle(raw: string, fallbackUid: string): string {
  const cleaned = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32);
  if (cleaned.length >= 2) return cleaned;
  return `dev_${fallbackUid.slice(0, 6)}`;
}

export async function ensureUserRecords(user: User): Promise<DeveloperProfile> {
  const uid = user.uid;
  const userRef = doc(db, 'users', uid);
  const profileRef = doc(db, 'profiles', uid);

  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid,
        email: (user.email || `${uid}@opencode.local`).slice(0, 254),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  try {
    const profileSnap = await getDoc(profileRef);
    if (profileSnap.exists()) {
      return profileSnap.data() as DeveloperProfile;
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Pessoa Desenvolvedora').slice(0, 80);
    const safeDisplayName = displayName.length >= 2 ? displayName : `${displayName} Dev`;
    const handle = sanitizeHandle(user.email?.split('@')[0] || safeDisplayName, uid);
    const fallbackAvatar = DEFAULT_AVATARS[uid.charCodeAt(0) % DEFAULT_AVATARS.length];
    const avatarUrl = (user.photoURL && user.photoURL.length <= 500) ? user.photoURL : fallbackAvatar;

    const newProfile = {
      uid,
      displayName: safeDisplayName,
      handle,
      bio: 'Colaborando em projetos de código aberto no OpenCode.',
      skills: ['TypeScript', 'Open Source'],
      avatarUrl,
      githubUrl: '',
      contributionsCount: 0,
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(profileRef, newProfile);
    const createdSnap = await getDoc(profileRef);
    return createdSnap.data() as DeveloperProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `profiles/${uid}`);
  }
}

export async function updateDeveloperProfile(
  uid: string,
  updates: {
    displayName: string;
    handle: string;
    bio: string;
    skills: string[];
    githubUrl: string;
    isPublic: boolean;
  },
): Promise<void> {
  const profileRef = doc(db, 'profiles', uid);
  try {
    await updateDoc(profileRef, {
      displayName: updates.displayName.trim().slice(0, 80),
      handle: sanitizeHandle(updates.handle, uid),
      bio: updates.bio.trim().slice(0, 320),
      skills: updates.skills.map((s) => s.trim().slice(0, 32)).filter(Boolean).slice(0, 8),
      githubUrl: updates.githubUrl.trim().slice(0, 200),
      isPublic: updates.isPublic,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
  }
}

export async function fetchPublicProfiles(): Promise<DeveloperProfile[]> {
  const path = 'profiles';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as DeveloperProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribePublicProjects(
  onData: (projects: Project[]) => void,
): Unsubscribe {
  const path = 'projects';
  const q = query(
    collection(db, path),
    where('visibility', '==', 'public'),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as Project);
      items.sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeMyProjects(
  uid: string,
  onData: (projects: Project[]) => void,
): Unsubscribe {
  const path = 'projects';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as Project);
      items.sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function createProject(
  profile: DeveloperProfile,
  input: {
    name: string;
    description: string;
    language: ProjectLanguage;
    license: ProjectLicense;
    difficulty: ProjectDifficulty;
    tags: string[];
    visibility: ProjectVisibility;
    initialCode?: string;
    initialFilePath?: string;
  },
): Promise<Project> {
  const slug = sanitizeId(input.name).slice(0, 48) || 'projeto';
  const projectId = makeDocId(slug);
  const projectRef = doc(db, 'projects', projectId);
  const memberRef = doc(db, 'projects', projectId, 'members', profile.uid);
  const readmeRef = doc(db, 'projects', projectId, 'files', 'readme-md');
  const mainFileRef = doc(db, 'projects', projectId, 'files', 'main-source');

  const safeFilePath = (input.initialFilePath || getDefaultFilePath(input.language)).slice(0, 160);
  const safeCode = (input.initialCode || getDefaultFileContent(input.name, input.language)).slice(0, 50000);
  const readmeContent = `# ${input.name.trim()}\n\n${input.description.trim()}\n\n## Como colaborar\n\n1. Escolha uma issue marcada com \`good-first-issue\`.\n2. Explore os arquivos na aba **Código** e clique em **Editar & Propor PR**.\n3. Envie seu Pull Request com uma descrição clara da melhoria.\n\n## Licença\n\nDistribuído sob a licença ${input.license}.\n`;

  try {
    const batch = writeBatch(db);
    batch.set(projectRef, {
      id: projectId,
      slug,
      name: input.name.trim().slice(0, 100),
      description: input.description.trim().slice(0, 600),
      language: input.language,
      license: input.license,
      difficulty: input.difficulty,
      tags: input.tags.map((t) => t.trim().slice(0, 32)).filter(Boolean).slice(0, 6),
      visibility: input.visibility,
      ownerId: profile.uid,
      ownerName: profile.displayName.slice(0, 80),
      ownerHandle: profile.handle.slice(0, 40),
      starsCount: 0,
      openIssuesCount: 0,
      contributorsCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(memberRef, {
      uid: profile.uid,
      displayName: profile.displayName.slice(0, 80),
      handle: profile.handle.slice(0, 40),
      avatarUrl: profile.avatarUrl.slice(0, 500),
      role: 'owner' as MemberRole,
      joinedAt: serverTimestamp(),
    });

    batch.set(readmeRef, {
      path: 'README.md',
      language: 'Markdown',
      content: readmeContent.slice(0, 50000),
      lastUpdatedBy: profile.uid,
      lastUpdatedByName: profile.displayName.slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(mainFileRef, {
      path: safeFilePath,
      language: input.language,
      content: safeCode,
      lastUpdatedBy: profile.uid,
      lastUpdatedByName: profile.displayName.slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    const createdSnap = await getDoc(projectRef);
    return createdSnap.data() as Project;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}`);
  }
}

export async function toggleProjectStar(
  projectId: string,
  uid: string,
): Promise<boolean> {
  const projectRef = doc(db, 'projects', projectId);
  const starRef = doc(db, 'projects', projectId, 'stars', uid);
  try {
    const starSnap = await getDoc(starRef);
    const batch = writeBatch(db);
    if (starSnap.exists()) {
      batch.delete(starRef);
      batch.update(projectRef, {
        starsCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(starRef, {
        uid,
        createdAt: serverTimestamp(),
      });
      batch.update(projectRef, {
        starsCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}/stars/${uid}`);
  }
}

export async function checkUserStarred(
  projectId: string,
  uid: string,
): Promise<boolean> {
  const starRef = doc(db, 'projects', projectId, 'stars', uid);
  try {
    const snap = await getDoc(starRef);
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `projects/${projectId}/stars/${uid}`);
  }
}

export async function joinProjectAsContributor(
  projectId: string,
  profile: DeveloperProfile,
): Promise<void> {
  const projectRef = doc(db, 'projects', projectId);
  const memberRef = doc(db, 'projects', projectId, 'members', profile.uid);
  const profileRef = doc(db, 'profiles', profile.uid);
  try {
    const batch = writeBatch(db);
    batch.set(memberRef, {
      uid: profile.uid,
      displayName: profile.displayName.slice(0, 80),
      handle: profile.handle.slice(0, 40),
      avatarUrl: profile.avatarUrl.slice(0, 500),
      role: 'contributor' as MemberRole,
      joinedAt: serverTimestamp(),
    });
    batch.update(projectRef, {
      contributorsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(profileRef, {
      contributionsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}/members/${profile.uid}`);
  }
}

export async function updateMemberRole(
  projectId: string,
  memberId: string,
  role: 'maintainer' | 'contributor',
): Promise<void> {
  const memberRef = doc(db, 'projects', projectId, 'members', memberId);
  try {
    await updateDoc(memberRef, { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}/members/${memberId}`);
  }
}

export function subscribeProjectFiles(
  projectId: string,
  onData: (files: ProjectFile[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/files`;
  const q = query(collection(db, path), orderBy('path', 'asc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectFile, 'id'>) })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function createProjectFile(
  projectId: string,
  profile: DeveloperProfile,
  input: { path: string; language: string; content: string },
): Promise<void> {
  const fileId = makeDocId(input.path);
  const fileRef = doc(db, 'projects', projectId, 'files', fileId);
  try {
    await setDoc(fileRef, {
      path: input.path.trim().slice(0, 160),
      language: input.language.trim().slice(0, 40) || 'TypeScript',
      content: input.content.slice(0, 50000),
      lastUpdatedBy: profile.uid,
      lastUpdatedByName: profile.displayName.slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projects/${projectId}/files/${fileId}`);
  }
}

export function subscribeProjectIssues(
  projectId: string,
  onData: (issues: ProjectIssue[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/issues`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectIssue, 'id'>) })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function fetchOpenIssuesAcrossProjects(projects: Project[]): Promise<ProjectIssue[]> {
  const subset = projects.filter((p) => p.visibility === 'public').slice(0, 6);
  const results = await Promise.all(
    subset.map(async (proj) => {
      const path = `projects/${proj.id}/issues`;
      try {
        const q = query(
          collection(db, path),
          where('status', 'in', ['aberta', 'em_progresso']),
          limit(10),
        );
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({
          id: d.id,
          projectId: proj.id,
          projectName: proj.name,
          ...(d.data() as Omit<ProjectIssue, 'id'>),
        }));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }),
  );
  return results.flat();
}

export async function createProjectIssue(
  projectId: string,
  profile: DeveloperProfile,
  input: { title: string; description: string; label: IssueLabel },
): Promise<void> {
  const issueId = makeDocId('issue');
  const issueRef = doc(db, 'projects', projectId, 'issues', issueId);
  const projectRef = doc(db, 'projects', projectId);
  const profileRef = doc(db, 'profiles', profile.uid);

  try {
    const batch = writeBatch(db);
    batch.set(issueRef, {
      title: input.title.trim().slice(0, 140),
      description: input.description.trim().slice(0, 4000),
      status: 'aberta' as IssueStatus,
      label: input.label,
      authorId: profile.uid,
      authorName: profile.displayName.slice(0, 80),
      assigneeId: '',
      assigneeName: '',
      commentsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(projectRef, {
      openIssuesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(profileRef, {
      contributionsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}/issues/${issueId}`);
  }
}

export async function claimOrReleaseIssue(
  projectId: string,
  issueId: string,
  profile: DeveloperProfile,
  action: 'claim' | 'release',
): Promise<void> {
  const issueRef = doc(db, 'projects', projectId, 'issues', issueId);
  try {
    await updateDoc(issueRef, {
      assigneeId: action === 'claim' ? profile.uid : '',
      assigneeName: action === 'claim' ? profile.displayName.slice(0, 80) : '',
      status: action === 'claim' ? 'em_progresso' : 'aberta',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}/issues/${issueId}`);
  }
}

export async function updateIssueStatus(
  projectId: string,
  issueId: string,
  currentStatus: IssueStatus,
  nextStatus: IssueStatus,
): Promise<void> {
  const issueRef = doc(db, 'projects', projectId, 'issues', issueId);
  const projectRef = doc(db, 'projects', projectId);
  try {
    const batch = writeBatch(db);
    batch.update(issueRef, {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    if (currentStatus !== 'fechada' && nextStatus === 'fechada') {
      batch.update(projectRef, {
        openIssuesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else if (currentStatus === 'fechada' && nextStatus !== 'fechada') {
      batch.update(projectRef, {
        openIssuesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}/issues/${issueId}`);
  }
}

export function subscribeIssueComments(
  projectId: string,
  issueId: string,
  onData: (comments: CommentEntry[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/issues/${issueId}/comments`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommentEntry, 'id'>) }))),
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function addIssueComment(
  projectId: string,
  issueId: string,
  profile: DeveloperProfile,
  body: string,
): Promise<void> {
  const commentId = makeDocId('cmt');
  const commentRef = doc(db, 'projects', projectId, 'issues', issueId, 'comments', commentId);
  const issueRef = doc(db, 'projects', projectId, 'issues', issueId);
  try {
    const batch = writeBatch(db);
    batch.set(commentRef, {
      authorId: profile.uid,
      authorName: profile.displayName.slice(0, 80),
      authorAvatar: profile.avatarUrl.slice(0, 500),
      body: body.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
    });
    batch.update(issueRef, {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}/issues/${issueId}/comments/${commentId}`);
  }
}

export function subscribeProjectPullRequests(
  projectId: string,
  onData: (prs: PullRequest[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/pullRequests`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PullRequest, 'id'>) }))),
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function createPullRequest(
  projectId: string,
  profile: DeveloperProfile,
  input: {
    title: string;
    description: string;
    targetFile: ProjectFile;
    proposedContent: string;
    linkedIssueId?: string;
  },
): Promise<void> {
  const prId = makeDocId('pr');
  const prRef = doc(db, 'projects', projectId, 'pullRequests', prId);
  const profileRef = doc(db, 'profiles', profile.uid);
  try {
    const batch = writeBatch(db);
    batch.set(prRef, {
      title: input.title.trim().slice(0, 140),
      description: input.description.trim().slice(0, 3000),
      targetFileId: input.targetFile.id,
      targetFilePath: input.targetFile.path.slice(0, 160),
      originalContent: input.targetFile.content.slice(0, 50000),
      proposedContent: input.proposedContent.slice(0, 50000),
      status: 'aberto',
      authorId: profile.uid,
      authorName: profile.displayName.slice(0, 80),
      linkedIssueId: (input.linkedIssueId || '').slice(0, 128),
      commentsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(profileRef, {
      contributionsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}/pullRequests/${prId}`);
  }
}

export async function mergePullRequest(
  projectId: string,
  pr: PullRequest,
  reviewer: DeveloperProfile,
): Promise<void> {
  const prRef = doc(db, 'projects', projectId, 'pullRequests', pr.id);
  const fileRef = doc(db, 'projects', projectId, 'files', pr.targetFileId);
  try {
    const batch = writeBatch(db);
    batch.update(prRef, {
      status: 'mesclado',
      updatedAt: serverTimestamp(),
    });
    batch.update(fileRef, {
      content: pr.proposedContent.slice(0, 50000),
      lastUpdatedBy: reviewer.uid,
      lastUpdatedByName: reviewer.displayName.slice(0, 80),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}/pullRequests/${pr.id}`);
  }
}

export async function closePullRequest(
  projectId: string,
  prId: string,
): Promise<void> {
  const prRef = doc(db, 'projects', projectId, 'pullRequests', prId);
  try {
    await updateDoc(prRef, {
      status: 'fechado',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}/pullRequests/${prId}`);
  }
}

export function subscribePRComments(
  projectId: string,
  prId: string,
  onData: (comments: CommentEntry[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/pullRequests/${prId}/comments`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommentEntry, 'id'>) }))),
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function addPRComment(
  projectId: string,
  prId: string,
  profile: DeveloperProfile,
  body: string,
): Promise<void> {
  const commentId = makeDocId('prcmt');
  const commentRef = doc(db, 'projects', projectId, 'pullRequests', prId, 'comments', commentId);
  const prRef = doc(db, 'projects', projectId, 'pullRequests', prId);
  try {
    const batch = writeBatch(db);
    batch.set(commentRef, {
      authorId: profile.uid,
      authorName: profile.displayName.slice(0, 80),
      authorAvatar: profile.avatarUrl.slice(0, 500),
      body: body.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
    });
    batch.update(prRef, {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}/pullRequests/${prId}/comments/${commentId}`);
  }
}

export function subscribeProjectDiscussions(
  projectId: string,
  onData: (discussions: Discussion[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/discussions`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Discussion, 'id'>) }))),
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function createDiscussion(
  projectId: string,
  profile: DeveloperProfile,
  input: { title: string; body: string; category: DiscussionCategory },
): Promise<void> {
  const discussionId = makeDocId('disc');
  const discRef = doc(db, 'projects', projectId, 'discussions', discussionId);
  try {
    await setDoc(discRef, {
      title: input.title.trim().slice(0, 140),
      body: input.body.trim().slice(0, 4000),
      category: input.category,
      authorId: profile.uid,
      authorName: profile.displayName.slice(0, 80),
      repliesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projects/${projectId}/discussions/${discussionId}`);
  }
}

export function subscribeDiscussionReplies(
  projectId: string,
  discussionId: string,
  onData: (replies: CommentEntry[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/discussions/${discussionId}/replies`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommentEntry, 'id'>) }))),
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function addDiscussionReply(
  projectId: string,
  discussionId: string,
  profile: DeveloperProfile,
  body: string,
): Promise<void> {
  const replyId = makeDocId('rep');
  const replyRef = doc(db, 'projects', projectId, 'discussions', discussionId, 'replies', replyId);
  const discRef = doc(db, 'projects', projectId, 'discussions', discussionId);
  try {
    const batch = writeBatch(db);
    batch.set(replyRef, {
      authorId: profile.uid,
      authorName: profile.displayName.slice(0, 80),
      authorAvatar: profile.avatarUrl.slice(0, 500),
      body: body.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
    });
    batch.update(discRef, {
      repliesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}/discussions/${discussionId}/replies/${replyId}`);
  }
}

export function subscribeProjectMembers(
  projectId: string,
  onData: (members: ProjectMember[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/members`;
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as ProjectMember)),
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function seedStarterProjects(profile: DeveloperProfile): Promise<void> {
  const starters: Array<{
    slug: string;
    name: string;
    description: string;
    language: ProjectLanguage;
    license: ProjectLicense;
    difficulty: ProjectDifficulty;
    tags: string[];
    files: Array<{ id: string; path: string; language: string; content: string }>;
    issue: { title: string; description: string; label: IssueLabel };
    pr: {
      title: string;
      description: string;
      targetFileId: string;
      targetFilePath: string;
      originalContent: string;
      proposedContent: string;
    };
    discussion: { title: string; body: string; category: DiscussionCategory };
  }> = [
    {
      slug: 'br-validators-ts',
      name: 'br-validators-ts',
      description:
        'Biblioteca TypeScript sem dependências para validação e formatação de CPF, CNPJ, CEP, PIX e chaves bancárias com tree-shaking completo.',
      language: 'TypeScript',
      license: 'MIT',
      difficulty: 'iniciante',
      tags: ['typescript', 'validacao', 'brasil', 'zero-deps'],
      files: [
        {
          id: 'readme-md',
          path: 'README.md',
          language: 'Markdown',
          content: `# br-validators-ts\n\nValidadores tipados e leves para documentos brasileiros.\n\n## Instalação\n\`\`\`bash\nnpm install br-validators-ts\n\`\`\`\n\n## Exemplo\n\`\`\`ts\nimport { isValidCPF } from 'br-validators-ts';\nisValidCPF('52998224725'); // true\n\`\`\`\n`,
        },
        {
          id: 'src-cpf-ts',
          path: 'src/cpf.ts',
          language: 'TypeScript',
          content: `export function stripDigits(value: string): string {\n  return value.replace(/\\D+/g, '');\n}\n\nexport function isValidCPF(raw: string): boolean {\n  const digits = stripDigits(raw);\n  if (digits.length !== 11 || /^(\\d)\\1+$/.test(digits)) {\n    return false;\n  }\n\n  const calcDigit = (sliceLen: number): number => {\n    let sum = 0;\n    for (let i = 0; i < sliceLen; i++) {\n      sum += Number(digits[i]) * (sliceLen + 1 - i);\n    }\n    const mod = (sum * 10) % 11;\n    return mod === 10 ? 0 : mod;\n  };\n\n  return calcDigit(9) === Number(digits[9]) && calcDigit(10) === Number(digits[10]);\n}\n`,
        },
      ],
      issue: {
        title: 'Adicionar função formatCPF com máscara padrão ###.###.###-##',
        description:
          'Precisamos exportar uma função formatCPF(raw: string): string em src/cpf.ts que higienize dígitos e retorne a máscara padrão brasileira, mantendo compatibilidade com entradas parciais.',
        label: 'good-first-issue',
      },
      pr: {
        title: 'feat(cpf): adiciona utilitário formatCPF com suporte a entrada parcial',
        description:
          'Implementa formatCPF em src/cpf.ts respeitando o limite de 11 dígitos e mantendo código livre de dependências externas.',
        targetFileId: 'src-cpf-ts',
        targetFilePath: 'src/cpf.ts',
        originalContent: `export function stripDigits(value: string): string {\n  return value.replace(/\\D+/g, '');\n}\n\nexport function isValidCPF(raw: string): boolean {\n  const digits = stripDigits(raw);\n  if (digits.length !== 11 || /^(\\d)\\1+$/.test(digits)) {\n    return false;\n  }\n\n  const calcDigit = (sliceLen: number): number => {\n    let sum = 0;\n    for (let i = 0; i < sliceLen; i++) {\n      sum += Number(digits[i]) * (sliceLen + 1 - i);\n    }\n    const mod = (sum * 10) % 11;\n    return mod === 10 ? 0 : mod;\n  };\n\n  return calcDigit(9) === Number(digits[9]) && calcDigit(10) === Number(digits[10]);\n}\n`,
        proposedContent: `export function stripDigits(value: string): string {\n  return value.replace(/\\D+/g, '');\n}\n\nexport function formatCPF(raw: string): string {\n  const digits = stripDigits(raw).slice(0, 11);\n  return digits\n    .replace(/(\\d{3})(\\d)/, '$1.$2')\n    .replace(/(\\d{3})(\\d)/, '$1.$2')\n    .replace(/(\\d{3})(\\d{1,2})$/, '$1-$2');\n}\n\nexport function isValidCPF(raw: string): boolean {\n  const digits = stripDigits(raw);\n  if (digits.length !== 11 || /^(\\d)\\1+$/.test(digits)) {\n    return false;\n  }\n\n  const calcDigit = (sliceLen: number): number => {\n    let sum = 0;\n    for (let i = 0; i < sliceLen; i++) {\n      sum += Number(digits[i]) * (sliceLen + 1 - i);\n    }\n    const mod = (sum * 10) % 11;\n    return mod === 10 ? 0 : mod;\n  };\n\n  return calcDigit(9) === Number(digits[9]) && calcDigit(10) === Number(digits[10]);\n}\n`,
      },
      discussion: {
        title: 'RFC: Suporte ao novo CNPJ alfanumérico de 2026',
        body: 'A Receita Federal anunciou o CNPJ alfanumérico. Vamos alinhar aqui como calcular o módulo 11 usando tabela ASCII para letras maiúsculas sem quebrar a API atual.',
        category: 'rfc',
      },
    },
    {
      slug: 'pulse-cli-go',
      name: 'pulse-cli',
      description:
        'Ferramenta de linha de comando em Go para monitorar endpoints HTTP, latência P95 e certificados TLS diretamente do terminal em CI/CD.',
      language: 'Go',
      license: 'Apache-2.0',
      difficulty: 'intermediario',
      tags: ['go', 'cli', 'observabilidade', 'devops'],
      files: [
        {
          id: 'readme-md',
          path: 'README.md',
          language: 'Markdown',
          content: `# pulse-cli\n\nVerificações de saúde HTTP rápidas e determinísticas para pipelines de CI.\n\n## Uso\n\`\`\`bash\npulse check https://api.exemplo.org/health --timeout 3s\n\`\`\`\n`,
        },
        {
          id: 'main-go',
          path: 'cmd/pulse/main.go',
          language: 'Go',
          content: `package main\n\nimport (\n\t"fmt"\n\t"net/http"\n\t"os"\n\t"time"\n)\n\nfunc checkEndpoint(url string, timeout time.Duration) (int, time.Duration, error) {\n\tclient := &http.Client{Timeout: timeout}\n\tstart := time.Now()\n\tresp, err := client.Get(url)\n\tif err != nil {\n\t\treturn 0, 0, err\n\t}\n\tdefer resp.Body.Close()\n\treturn resp.StatusCode, time.Since(start), nil\n}\n\nfunc main() {\n\tif len(os.Args) < 2 {\n\t\tfmt.Println("uso: pulse <url>")\n\t\tos.Exit(1)\n\t}\n\tcode, elapsed, err := checkEndpoint(os.Args[1], 5*time.Second)\n\tif err != nil {\n\t\tfmt.Fprintf(os.Stderr, "erro: %v\\n", err)\n\t\tos.Exit(1)\n\t}\n\tfmt.Printf("status=%d duracao=%s\\n", code, elapsed.Round(time.Millisecond))\n}\n`,
        },
      ],
      issue: {
        title: 'Suportar flag --json para integrar saída com GitHub Actions',
        description:
          'Adicionar suporte a saída JSON estruturada contendo status, duracao_ms e timestamp ISO para facilitar consumo em scripts de deploy.',
        label: 'feature',
      },
      pr: {
        title: 'fix(http): garante User-Agent explícito nas requisições de probe',
        description: 'Alguns WAFs bloqueiam Go-http-client padrão. Adiciona header User-Agent pulse-cli/1.0.',
        targetFileId: 'main-go',
        targetFilePath: 'cmd/pulse/main.go',
        originalContent: `package main\n\nimport (\n\t"fmt"\n\t"net/http"\n\t"os"\n\t"time"\n)\n\nfunc checkEndpoint(url string, timeout time.Duration) (int, time.Duration, error) {\n\tclient := &http.Client{Timeout: timeout}\n\tstart := time.Now()\n\tresp, err := client.Get(url)\n\tif err != nil {\n\t\treturn 0, 0, err\n\t}\n\tdefer resp.Body.Close()\n\treturn resp.StatusCode, time.Since(start), nil\n}\n`,
        proposedContent: `package main\n\nimport (\n\t"fmt"\n\t"net/http"\n\t"os"\n\t"time"\n)\n\nfunc checkEndpoint(url string, timeout time.Duration) (int, time.Duration, error) {\n\tclient := &http.Client{Timeout: timeout}\n\treq, err := http.NewRequest(http.MethodGet, url, nil)\n\tif err != nil {\n\t\treturn 0, 0, err\n\t}\n\treq.Header.Set("User-Agent", "pulse-cli/1.0")\n\tstart := time.Now()\n\tresp, err := client.Do(req)\n\tif err != nil {\n\t\treturn 0, 0, err\n\t}\n\tdefer resp.Body.Close()\n\treturn resp.StatusCode, time.Since(start), nil\n}\n`,
      },
      discussion: {
        title: 'Arquitetura: Concorrência com worker pool para múltiplos endpoints',
        body: 'Qual limite de goroutines simultâneas devemos adotar como padrão quando o usuário passar um arquivo YAML com 200+ URLs?',
        category: 'arquitetura',
      },
    },
    {
      slug: 'py-dados-abertos',
      name: 'py-dados-abertos',
      description:
        'Kit Python para ingestão, limpeza e normalização de planilhas CSV públicas do Portal da Transparência e IBGE com tipagem rigorosa.',
      language: 'Python',
      license: 'MIT',
      difficulty: 'iniciante',
      tags: ['python', 'dados-abertos', 'etl', 'csv'],
      files: [
        {
          id: 'readme-md',
          path: 'README.md',
          language: 'Markdown',
          content: `# py-dados-abertos\n\nFerramentas simples para transformar CSVs governamentais com encoding ISO-8859-1 em datasets limpos.\n`,
        },
        {
          id: 'cleaner-py',
          path: 'dados_abertos/cleaner.py',
          language: 'Python',
          content: `import csv\nfrom pathlib import Path\n\n\ndef normalize_currency(raw: str) -> float:\n    cleaned = raw.strip().replace("R$", "").replace(".", "").replace(",", ".")\n    return float(cleaned) if cleaned else 0.0\n\n\ndef load_public_csv(filepath: Path, encoding: str = "latin-1") -> list[dict[str, str]]:\n    with filepath.open("r", encoding=encoding, newline="") as handle:\n        reader = csv.DictReader(handle, delimiter=";")\n        return [{k.strip(): v.strip() for k, v in row.items() if k} for row in reader]\n`,
        },
      ],
      issue: {
        title: 'Tratar valores nulos como "N/I" e "-" em normalize_currency',
        description:
          'Algumas colunas de despesas trazem "-" ou "N/I" em vez de string vazia, causando ValueError na conversão para float.',
        label: 'bug',
      },
      pr: {
        title: 'docs: adiciona exemplos práticos de leitura de despesas no README',
        description: 'Documenta o parâmetro delimiter=";" e exemplos de conversão monetária.',
        targetFileId: 'readme-md',
        targetFilePath: 'README.md',
        originalContent: `# py-dados-abertos\n\nFerramentas simples para transformar CSVs governamentais com encoding ISO-8859-1 em datasets limpos.\n`,
        proposedContent: `# py-dados-abertos\n\nFerramentas simples para transformar CSVs governamentais com encoding ISO-8859-1 em datasets limpos.\n\n## Uso rápido\n\`\`\`python\nfrom pathlib import Path\nfrom dados_abertos.cleaner import load_public_csv, normalize_currency\n\nlinhas = load_public_csv(Path("despesas.csv"))\ntotal = sum(normalize_currency(l["VALOR"]) for l in linhas)\n\`\`\`\n`,
      },
      discussion: {
        title: 'Dúvida: Migrar parser principal para Polars opcional?',
        body: 'Para arquivos acima de 500MB, o módulo csv padrão fica lento. Faz sentido oferecer um extra `[fast]` com Polars?',
        category: 'duvida',
      },
    },
    {
      slug: 'ferro-kv',
      name: 'ferro-kv',
      description:
        'Motor de armazenamento chave-valor embarcado em Rust com Write-Ahead Log (WAL), compactação incremental e zero-copy reads.',
      language: 'Rust',
      license: 'MPL-2.0',
      difficulty: 'avancado',
      tags: ['rust', 'storage', 'lsm-tree', 'systems'],
      files: [
        {
          id: 'readme-md',
          path: 'README.md',
          language: 'Markdown',
          content: `# ferro-kv\n\nArmazenamento chave-valor embarcado inspirado em Bitcask e LSM-Trees.\n`,
        },
        {
          id: 'lib-rs',
          path: 'src/lib.rs',
          language: 'Rust',
          content: `use std::collections::HashMap;\n\npub struct MemTable {\n    entries: HashMap<Vec<u8>, Option<Vec<u8>>>,\n    approx_bytes: usize,\n}\n\nimpl MemTable {\n    pub fn new() -> Self {\n        Self {\n            entries: HashMap::new(),\n            approx_bytes: 0,\n        }\n    }\n\n    pub fn put(&mut self, key: Vec<u8>, value: Vec<u8>) {\n        self.approx_bytes += key.len() + value.len();\n        self.entries.insert(key, Some(value));\n    }\n\n    pub fn get(&self, key: &[u8]) -> Option<&[u8]> {\n        self.entries.get(key).and_then(|v| v.as_deref())\n    }\n}\n`,
        },
      ],
      issue: {
        title: 'Implementar método delete com tombstone explícito na MemTable',
        description:
          'Atualmente entries já armazena Option<Vec<u8>>, falta expor pub fn delete(&mut self, key: Vec<u8>) gravando None para propagação na compactação.',
        label: 'good-first-issue',
      },
      pr: {
        title: 'refactor(memtable): implementa trait Default para MemTable',
        description: 'Resolve aviso do clippy new_without_default em src/lib.rs.',
        targetFileId: 'lib-rs',
        targetFilePath: 'src/lib.rs',
        originalContent: `use std::collections::HashMap;\n\npub struct MemTable {\n    entries: HashMap<Vec<u8>, Option<Vec<u8>>>,\n    approx_bytes: usize,\n}\n`,
        proposedContent: `use std::collections::HashMap;\n\n#[derive(Default)]\npub struct MemTable {\n    entries: HashMap<Vec<u8>, Option<Vec<u8>>>,\n    approx_bytes: usize,\n}\n`,
      },
      discussion: {
        title: 'Anúncio: Roadmap da v0.2 com suporte a checksum CRC32 no WAL',
        body: 'A v0.2 focará em integridade de disco após quedas de energia. Interessados em ajudar nos testes de fuzzing são bem-vindos!',
        category: 'anuncio',
      },
    },
  ];

  const createdProjects: Array<{ id: string; spec: (typeof starters)[number] }> = [];

  // Batch 1: Create projects, owner membership, and repository files
  try {
    const batch1 = writeBatch(db);
    for (const spec of starters) {
      const projectId = makeDocId(spec.slug);
      createdProjects.push({ id: projectId, spec });
      const projectRef = doc(db, 'projects', projectId);
      const memberRef = doc(db, 'projects', projectId, 'members', profile.uid);

      batch1.set(projectRef, {
        id: projectId,
        slug: spec.slug,
        name: spec.name,
        description: spec.description,
        language: spec.language,
        license: spec.license,
        difficulty: spec.difficulty,
        tags: spec.tags,
        visibility: 'public',
        ownerId: profile.uid,
        ownerName: profile.displayName.slice(0, 80),
        ownerHandle: profile.handle.slice(0, 40),
        starsCount: 0,
        openIssuesCount: 0,
        contributorsCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch1.set(memberRef, {
        uid: profile.uid,
        displayName: profile.displayName.slice(0, 80),
        handle: profile.handle.slice(0, 40),
        avatarUrl: profile.avatarUrl.slice(0, 500),
        role: 'owner',
        joinedAt: serverTimestamp(),
      });

      for (const f of spec.files) {
        const fileRef = doc(db, 'projects', projectId, 'files', f.id);
        batch1.set(fileRef, {
          path: f.path,
          language: f.language,
          content: f.content,
          lastUpdatedBy: profile.uid,
          lastUpdatedByName: profile.displayName.slice(0, 80),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch1.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'projects/seed-batch1');
  }

  // Batch 2: Create initial issue, pull request, and discussion per project
  try {
    const batch2 = writeBatch(db);
    for (const { id: projectId, spec } of createdProjects) {
      const projectRef = doc(db, 'projects', projectId);
      const issueRef = doc(db, 'projects', projectId, 'issues', makeDocId('issue'));
      const prRef = doc(db, 'projects', projectId, 'pullRequests', makeDocId('pr'));
      const discRef = doc(db, 'projects', projectId, 'discussions', makeDocId('disc'));

      batch2.set(issueRef, {
        title: spec.issue.title,
        description: spec.issue.description,
        status: 'aberta',
        label: spec.issue.label,
        authorId: profile.uid,
        authorName: profile.displayName.slice(0, 80),
        assigneeId: '',
        assigneeName: '',
        commentsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch2.update(projectRef, {
        openIssuesCount: increment(1),
        updatedAt: serverTimestamp(),
      });

      batch2.set(prRef, {
        title: spec.pr.title,
        description: spec.pr.description,
        targetFileId: spec.pr.targetFileId,
        targetFilePath: spec.pr.targetFilePath,
        originalContent: spec.pr.originalContent,
        proposedContent: spec.pr.proposedContent,
        status: 'aberto',
        authorId: profile.uid,
        authorName: profile.displayName.slice(0, 80),
        linkedIssueId: '',
        commentsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch2.set(discRef, {
        title: spec.discussion.title,
        body: spec.discussion.body,
        category: spec.discussion.category,
        authorId: profile.uid,
        authorName: profile.displayName.slice(0, 80),
        repliesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'projects/seed-batch2');
  }
}

function getDefaultFilePath(language: ProjectLanguage): string {
  switch (language) {
    case 'TypeScript':
      return 'src/index.ts';
    case 'JavaScript':
      return 'src/index.js';
    case 'Python':
      return 'src/main.py';
    case 'Rust':
      return 'src/lib.rs';
    case 'Go':
      return 'main.go';
    case 'C++':
      return 'src/main.cpp';
    default:
      return 'src/main.txt';
  }
}

function getDefaultFileContent(name: string, language: ProjectLanguage): string {
  switch (language) {
    case 'TypeScript':
      return `// Ponto de entrada de ${name}\nexport function greetContributor(name: string): string {\n  return \`Olá, \${name}! Obrigado por colaborar com ${name}.\`;\n}\n`;
    case 'Python':
      return `\"\"\"Módulo principal de ${name}.\"\"\"\n\ndef greet_contributor(name: str) -> str:\n    return f"Olá, {name}! Obrigado por colaborar com ${name}."\n`;
    case 'Rust':
      return `pub fn greet_contributor(name: &str) -> String {\n    format!("Olá, {}! Obrigado por colaborar com ${name}.", name)\n}\n`;
    case 'Go':
      return `package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Bem-vindo ao projeto ${name}")\n}\n`;
    default:
      return `// Código inicial de ${name}\n`;
  }
}
