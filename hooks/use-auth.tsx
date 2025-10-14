import {
  type AuthRequestPromptOptions,
  type AuthSessionRedirectUriOptions,
  type AuthSessionResult,
  exchangeCodeAsync,
} from 'expo-auth-session';
import * as Google from 'expo-auth-session/providers/google';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import {
  PropsWithChildren,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';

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

type SuccessAuthResult = AuthSessionResult & {
  type: 'success';
  params: Record<string, string>;
  authentication: {
    accessToken?: string | null;
  } | null;
};

const isSuccessResult = (result: AuthSessionResult): result is SuccessAuthResult =>
  result.type === 'success';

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

  const appOwnership = Constants.appOwnership ?? 'standalone';

  const getReversedClientId = useCallback((clientId?: string) => {
    const suffix = '.apps.googleusercontent.com';
    if (!clientId || !clientId.endsWith(suffix)) {
      return null;
    }
    return `com.googleusercontent.apps.${clientId.replace(suffix, '')}`;
  }, []);

  // Only use the Expo Auth Proxy when we explicitly ask for the "local" env and
  // we're running on a native platform (the proxy is not needed on web).
  const useProxy =
    authEnvironment === 'local' && Platform.OS !== 'web' && appOwnership === 'expo';

  const iosRedirectScheme = useMemo(
    () => getReversedClientId(clientConfig.iosClientId),
    [clientConfig.iosClientId, getReversedClientId]
  );
  const androidRedirectScheme = useMemo(
    () => getReversedClientId(clientConfig.androidClientId),
    [clientConfig.androidClientId, getReversedClientId]
  );

  const logDebug = useCallback(
    (message: string, extra?: Record<string, unknown>) => {
      const summary = {
        env: authEnvironment,
        platform: Platform.OS,
        ownership: appOwnership,
        useProxy,
        ...extra,
      };
      console.log(`[auth] ${message}`, summary);
    },
    [appOwnership, authEnvironment, useProxy]
  );

  useEffect(() => {
    if (authEnvironment === 'local' && appOwnership !== 'expo' && Platform.OS !== 'web') {
      logDebug('Auth proxy disabled because app is not running in Expo Go');
    }
  }, [appOwnership, authEnvironment, logDebug]);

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

    if (Platform.OS === 'ios' && iosRedirectScheme) {
      return {
        native: `${iosRedirectScheme}:/oauthredirect`,
      };
    }

    if (Platform.OS === 'android' && androidRedirectScheme) {
      return {
        native: `${androidRedirectScheme}:/oauthredirect`,
      };
    }

    return {
      // Standalone builds use the app scheme registered in app.json.
      scheme: 'pocguideapp',
      native: 'pocguideapp://redirect',
    };
  }, [androidRedirectScheme, expoSlug, iosRedirectScheme, ownerSegment, useProxy]);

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
      clientId: useProxy ? expoClientId : undefined,
      scopes: ['openid', 'profile', 'email'],
    };
  }, [clientConfig, useProxy]);

  const [request, response, promptAsync] = Google.useAuthRequest(
    requestConfig,
    redirectUriOptions as RedirectUriOptions
  );

  const latestResponseRef = useRef<AuthSessionResult | null>(null);

  useEffect(() => {
    latestResponseRef.current = response;
  }, [response]);

  useEffect(() => {
    logDebug('Initialized Google auth request', {
      hasWebClientId: !!requestConfig.webClientId,
      hasIosClientId: !!requestConfig.iosClientId,
      hasAndroidClientId: !!requestConfig.androidClientId,
      hasExpoClientId: !!clientConfig.expoClientId,
      effectiveClientId: requestConfig.clientId ?? requestConfig.iosClientId ?? requestConfig.webClientId,
      redirectConfig: redirectUriOptions,
    });
  }, [clientConfig, logDebug, redirectUriOptions, requestConfig]);

  const waitForAuthentication = useCallback(
    async (initialResult: AuthSessionResult): Promise<AuthSessionResult> => {
      if (initialResult.type !== 'success') {
        return initialResult;
      }

      if (initialResult.authentication?.accessToken) {
        return initialResult;
      }

      const timeoutMs = 5000;
      const pollIntervalMs = 100;
      const start = Date.now();

      while (Date.now() - start < timeoutMs) {
        const current = latestResponseRef.current;
        if (current) {
          if (current.type === 'error') {
            return current;
          }
          if (current.type === 'success' && current.authentication?.accessToken) {
            return current;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
      }

      return latestResponseRef.current ?? initialResult;
    },
    []
  );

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
    logDebug('Starting Google sign-in', {
      hasRequest: !!request,
      promptRedirectUri: request?.redirectUri,
    });

    try {
      if (request) {
        try {
          const config = await request.getAuthRequestConfigAsync();
          logDebug('Resolved Google auth request config', {
            resolvedClientId: config.clientId,
            resolvedRedirectUri: config.redirectUri,
            responseType: config.responseType,
            scopeCount: config.scopes?.length ?? 0,
            extraParams: config.extraParams,
          });
          if (request.url) {
            logDebug('Preloaded Google auth URL', { url: request.url });
          }
        } catch (configError) {
          logDebug('Failed to inspect auth request config', {
            message: configError instanceof Error ? configError.message : configError,
          });
        }
      }

      const result = await promptAsync({ useProxy } as AuthRequestPromptOptions & {
        useProxy: boolean;
      });
      const resultIsSuccess = isSuccessResult(result);
      logDebug('Received Google sign-in result', {
        type: result.type,
        error: result.type === 'error' ? result.error : undefined,
        accessToken:
          resultIsSuccess && result.authentication?.accessToken ? 'present' : 'missing',
        params: resultIsSuccess ? result.params : undefined,
      });

      const finalResult = await waitForAuthentication(result);
      const successResult = isSuccessResult(finalResult) ? finalResult : undefined;
      logDebug('Resolved final Google auth result', {
        type: finalResult.type,
        accessToken:
          successResult &&
          (successResult.authentication?.accessToken || successResult.params?.access_token)
            ? 'present'
            : 'missing',
        hasCode: successResult ? !!successResult.params?.code : false,
      });

      if (!successResult) {
        if (finalResult.type === 'error') {
          setError(finalResult.error?.message ?? 'Google sign-in failed.');
        }
        return;
      }

      let accessToken =
        successResult.authentication?.accessToken ?? successResult.params?.access_token;

      if (!accessToken && successResult.params?.code && request) {
        try {
          const config = await request.getAuthRequestConfigAsync();
          const tokenResponse = await exchangeCodeAsync(
            {
              clientId: config.clientId,
              code: successResult.params.code,
              redirectUri: config.redirectUri,
              extraParams: {
                code_verifier: request.codeVerifier ?? '',
              },
            },
            Google.discovery
          );
          accessToken = tokenResponse.accessToken;
          logDebug('Exchanged auth code for access token', {
            receivedAccessToken: !!accessToken,
          });
        } catch (exchangeError) {
          logDebug('Failed to exchange auth code', {
            message: exchangeError instanceof Error ? exchangeError.message : exchangeError,
          });
          setError('Google sign-in failed while exchanging the authorization code.');
          return;
        }
      }

      if (!accessToken) {
        setError('Google sign-in did not return an access token.');
        return;
      }

      const profile = await fetchGoogleProfile(accessToken);
      setUser(profile);
      await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(profile));
    } catch (signInError) {
      logDebug('Google sign-in threw', {
        message: signInError instanceof Error ? signInError.message : signInError,
      });
      setError(signInError instanceof Error ? signInError.message : 'Google sign-in failed.');
    } finally {
      setIsAuthenticating(false);
    }
  }, [clientConfig, logDebug, promptAsync, request, useProxy, waitForAuthentication]);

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
