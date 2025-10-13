import {
  PropsWithChildren,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import {
  type AuthRequestPromptOptions,
  type AuthSessionRedirectUriOptions,
} from 'expo-auth-session';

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
  expoClientId?: string;
  clientId?: string;
};

type AuthEnvironment = 'local' | 'preview' | 'production';

type RedirectUriOptions = Partial<AuthSessionRedirectUriOptions> & {
  projectNameForProxy?: string;
};

const parseAuthEnvironment = (): AuthEnvironment => {
  const envValue = process.env.EXPO_PUBLIC_AUTH_ENV?.toLowerCase();

  if (envValue === 'local' || envValue === 'preview' || envValue === 'production') {
    return envValue;
  }

  return 'production';
};

const loadClientConfig = (): GoogleClientConfig => ({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  expoClientId: process.env.EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID,
  clientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
});

const hasClientConfig = (config: GoogleClientConfig, useProxy: boolean) => {
  if (Platform.OS === 'web') {
    return !!config.webClientId;
  }

  if (useProxy) {
    return !!config.expoClientId;
  }

  if (Platform.OS === 'ios') {
    return !!config.iosClientId;
  }

  if (Platform.OS === 'android') {
    return !!config.androidClientId;
  }

  return !!config.clientId;
};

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

  // Toggle the redirect flow with a single environment variable so the intent
  // is obvious to anyone configuring the project.
  const authEnvironment = useMemo(parseAuthEnvironment, []);

  // Only use the Expo Auth Proxy when we explicitly ask for the "local" env and
  // we're running on a native platform (the proxy is not needed on web).
  const useProxy = authEnvironment === 'local' && Platform.OS !== 'web';

  // These values build the proxy URL (https://auth.expo.io/@owner/slug).
  // Falling back keeps things working even if the optional env variables
  // are not provided.
  const expoOwner =
    process.env.EXPO_PUBLIC_EXPO_OWNER ?? Constants.expoConfig?.owner ?? 'anonymous';
  const expoSlug = Constants.expoConfig?.slug ?? 'poc-app';
  // Ensure the proxy URL always contains the @username prefix expected by Expo.
  const ownerSegment = expoOwner.startsWith('@') ? expoOwner : `@${expoOwner}`;

  const redirectUriOptions = useMemo<RedirectUriOptions>(() => {
    if (useProxy) {
      return {
        projectNameForProxy: `${ownerSegment}/${expoSlug}`,
      };
    }

    return {
      // Standalone builds use the app scheme registered in app.json.
      scheme: 'pocguideapp',
      native: 'pocguideapp://redirect',
    };
  }, [expoSlug, ownerSegment, useProxy]);

  // Build the Google auth request in a single memoized object so tests and lint tools can
  // clearly see which client ID is used for each runtime mode.
  const requestConfig = useMemo(() => {
    const {
      webClientId,
      iosClientId,
      androidClientId,
      expoClientId,
      clientId,
    } = clientConfig;

    return {
      webClientId,
      iosClientId: useProxy ? undefined : iosClientId,
      androidClientId: useProxy ? undefined : androidClientId,
      clientId: useProxy ? expoClientId : clientId,
      scopes: ['openid', 'profile', 'email'],
      responseType: 'token' as const,
    };
  }, [clientConfig, useProxy]);

  const [request, , promptAsync] = Google.useAuthRequest(
    requestConfig,
    redirectUriOptions as RedirectUriOptions
  );

  useEffect(() => {
    if (request?.redirectUri) {
      console.log('redirectUri', request.redirectUri);
    }
  }, [request?.redirectUri]);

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
    if (!hasClientConfig(clientConfig, useProxy)) {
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
      const result = await promptAsync({ useProxy } as AuthRequestPromptOptions & {
        useProxy: boolean;
      });
      console.log('Google result', result);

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
      console.error('Google sign-in threw', signInError);
      setError(signInError instanceof Error ? signInError.message : 'Google sign-in failed.');
    } finally {
      setIsAuthenticating(false);
    }
  }, [clientConfig, promptAsync, request, useProxy]);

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
