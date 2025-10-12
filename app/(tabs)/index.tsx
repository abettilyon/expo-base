import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { useCallback } from 'react';

import { useAuth } from '@/hooks/use-auth';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

export default function HomeScreen() {
  const { user, isInitializing, isAuthenticating, signInWithGoogle, signOut, error } = useAuth();

  const handleSignIn = useCallback(() => {
    void signInWithGoogle();
  }, [signInWithGoogle]);

  const handleSignOut = useCallback(() => {
    void signOut();
  }, [signOut]);

  if (isInitializing) {
    return (
      <ThemedView style={styles.container}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      {user ? (
        <>
          <ThemedText type="title">{`Welcome ${user.name}`}</ThemedText>
          <ThemedText>{`You're signed in as ${user.email}.`}</ThemedText>
          <Pressable onPress={handleSignOut} accessibilityRole="button">
            <ThemedText type="link">Log Out</ThemedText>
          </Pressable>
        </>
      ) : (
        <>
          <ThemedText type="title">Welcome</ThemedText>
          <ThemedText>Sign in with your Google account to continue.</ThemedText>
          {error ? <ThemedText style={styles.errorText}>{error}</ThemedText> : null}
          <Pressable
            onPress={handleSignIn}
            style={({ pressed }) => [
              styles.signInButton,
              pressed && !isAuthenticating ? styles.signInButtonPressed : null,
            ]}
            accessibilityRole="button"
            disabled={isAuthenticating}
          >
            {isAuthenticating ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <ThemedText lightColor="#ffffff" darkColor="#ffffff" style={styles.signInButtonText}>
                Continue with Google
              </ThemedText>
            )}
          </Pressable>
        </>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  signInButton: {
    alignItems: 'center',
    backgroundColor: '#4285F4',
    borderRadius: 8,
    paddingHorizontal: 24,
    paddingVertical: 14,
    width: '100%',
    maxWidth: 280,
  },
  signInButtonPressed: {
    opacity: 0.85,
  },
  signInButtonText: {
    fontWeight: '600',
    fontSize: 16,
  },
  errorText: {
    color: '#cc0000',
    textAlign: 'center',
  },
});
