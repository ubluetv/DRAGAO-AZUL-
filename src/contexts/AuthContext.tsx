import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser } from '../firebase';
import { ensureUserRecords } from '../services/opencodeService';
import type { DeveloperProfile } from '../types/opencode';

interface AuthContextValue {
  user: User | null;
  profile: DeveloperProfile | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: (next: DeveloperProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<DeveloperProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const ensured = await ensureUserRecords(firebaseUser);
          setProfile(ensured);
          setAuthError(null);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Erro ao carregar perfil.');
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const loginWithGoogle = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const signedInUser = await signInWithGoogle();
      const ensured = await ensureUserRecords(signedInUser);
      setProfile(ensured);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Falha na autenticação com Google.');
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = async () => {
    setAuthLoading(true);
    try {
      await signOutUser();
      setProfile(null);
    } finally {
      setAuthLoading(false);
    }
  };

  const refreshProfile = (next: DeveloperProfile) => {
    setProfile(next);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        authLoading,
        authError,
        loginWithGoogle,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return ctx;
}
