import {
  PropsWithChildren,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';

WebBrowser.maybeCompleteAuthSession();

type AuthUser = {
  name: string;
  email: string;
  picture?: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  isInitializing: boolean;
  isAuthenticating: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_KEY = 'auth-user';

type GoogleClientConfig = {
  webClientId?: string;
  iosClientId?: string;
  androidClientId?: string;
  clientId?: string;
};

const loadClientConfig = (): GoogleClientConfig => ({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  clientId:
    process.env.EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID ?? process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
});

const hasClientConfig = (config: GoogleClientConfig) =>
  !!(config.webClientId || config.iosClientId || config.androidClientId || config.clientId);

const fetchGoogleProfile = async (accessToken: string): Promise<AuthUser> => {
  const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error('Unable to fetch Google profile information.');
  }

  const { name, email, picture } = (await response.json()) as {
    name: string;
    email: string;
    picture?: string;
  };

  if (!name || !email) {
    throw new Error('Google profile did not return a name and email.');
  }

  return { name, email, picture };
};

export function AuthProvider({ children }: PropsWithChildren<unknown>) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clientConfig = useMemo(loadClientConfig, []);

  const [request, , promptAsync] = Google.useAuthRequest({
    webClientId: clientConfig.webClientId,
    iosClientId: clientConfig.iosClientId,
    androidClientId: clientConfig.androidClientId,
    clientId: clientConfig.clientId,
    scopes: ['openid', 'profile', 'email'],
    responseType: 'token',
  });

  useEffect(() => {
    let isMounted = true;

    SecureStore.getItemAsync(STORAGE_KEY)
      .then((storedUser) => {
        if (!isMounted || !storedUser) {
          return;
        }

        try {
          setUser(JSON.parse(storedUser) as AuthUser);
        } catch (storageError) {
          console.warn('Failed to parse stored auth user', storageError);
        }
      })
      .catch((storageError) => {
        console.warn('Failed to load stored auth user', storageError);
      })
      .finally(() => {
        if (isMounted) {
          setIsInitializing(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!hasClientConfig(clientConfig)) {
      setError(
        'Missing Google OAuth client IDs. Set EXPO_PUBLIC_GOOGLE_* environment variables before trying again.'
      );
      return;
    }

    if (!request) {
      setError('Google sign-in is not ready yet. Please wait a moment and try again.');
      return;
    }

    setIsAuthenticating(true);
    setError(null);

    try {
      const result = await promptAsync();

      if (result.type !== 'success' || !result.authentication?.accessToken) {
        if (result.type === 'error') {
          setError(result.error?.message ?? 'Google sign-in failed.');
        }
        return;
      }

      const profile = await fetchGoogleProfile(result.authentication.accessToken);
      setUser(profile);
      await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(profile));
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : 'Google sign-in failed.');
    } finally {
      setIsAuthenticating(false);
    }
  }, [clientConfig, promptAsync, request]);

  const signOut = useCallback(async () => {
    setError(null);
    setUser(null);
    try {
      await SecureStore.deleteItemAsync(STORAGE_KEY);
    } catch (storageError) {
      console.warn('Failed to clear stored auth user', storageError);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isInitializing,
      isAuthenticating,
      error,
      signInWithGoogle,
      signOut,
    }),
    [user, isInitializing, isAuthenticating, error, signInWithGoogle, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
};
