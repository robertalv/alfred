import "@/global.css";
import { env } from "@alfred/env/native";
import { api } from "@alfred/backend/convex/_generated/api";
import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react";
import { ConvexReactClient, useConvexAuth, useQuery, useMutation } from "convex/react";
import { Stack } from "expo-router";
import { HeroUINativeProvider, Spinner } from "heroui-native";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState, useCallback } from "react";

import { AppThemeProvider } from "@/contexts/app-theme-context";
import { ToastProvider } from "@/components/toast";
import { AuthScreen } from "@/components/auth-screen";
import WelcomeScreen from "@/app/welcome";
import { LoadingTransition } from "@/components/loading-transition";
import { OnboardingWizard } from "@/components/onboarding-wizard";
import { authClient } from "@/lib/auth-client";

export const unstable_settings = {
  initialRouteName: "(tabs)",
};

const convex = new ConvexReactClient(env.EXPO_PUBLIC_CONVEX_URL, {
  unsavedChangesWarning: false,
});

// Design tokens for consistent styling
const COLORS = {
  background: "#111111",
};

function StackLayout() {
  return (
    <Stack 
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.background },
        headerTintColor: "#ffffff",
        contentStyle: { backgroundColor: COLORS.background },
        headerShown: false,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen 
        name="chat/[coachId]" 
        options={{ 
          headerShown: true, 
          title: "Chat",
          headerStyle: { backgroundColor: COLORS.background },
          headerTintColor: "#ffffff",
        }} 
      />
      <Stack.Screen 
        name="onboarding/index" 
        options={{ 
          headerShown: true, 
          title: "Setup", 
          presentation: "modal",
          headerStyle: { backgroundColor: COLORS.background },
          headerTintColor: "#ffffff",
        }} 
      />
      <Stack.Screen name="modal" options={{ title: "Modal", presentation: "modal" }} />
      <Stack.Screen name="habit/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="habit/new" options={{ headerShown: false }} />
      <Stack.Screen name="habit/edit" options={{ headerShown: false }} />
      <Stack.Screen name="habit/calendar" options={{ headerShown: false }} />
      <Stack.Screen name="habit/settings" options={{ headerShown: false }} />
      <Stack.Screen name="habit/templates" options={{ headerShown: false }} />
      <Stack.Screen name="habit/achievements" options={{ headerShown: false }} />
      <Stack.Screen name="habit/groups/index" options={{ headerShown: false }} />
      <Stack.Screen name="habit/groups/new" options={{ headerShown: false }} />
      <Stack.Screen name="habit/groups/edit" options={{ headerShown: false }} />
      <Stack.Screen name="habit/groups/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="habit/groups/assign" options={{ headerShown: false }} />
    </Stack>
  );
}

const WELCOME_SEEN_KEY = "alfred_welcome_seen";

type AppState = "loading" | "welcome" | "auth" | "loading_transition" | "onboarding" | "main";

function RootLayoutNav() {
  const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
  const [hasSeenWelcome, setHasSeenWelcome] = useState<boolean | null>(null);
  const [showLoadingTransition, setShowLoadingTransition] = useState(false);
  const [wasJustAuthenticated, setWasJustAuthenticated] = useState(false);

  // Query user profile to check onboarding status
  const user = useQuery(
    api.users.getCurrentUser,
    isAuthenticated ? {} : "skip"
  );
  
  // Mutation to ensure user profile exists
  const getOrCreateUser = useMutation(api.users.getOrCreateCurrentUser);

  // Check if user has seen welcome screen
  useEffect(() => {
    AsyncStorage.getItem(WELCOME_SEEN_KEY).then((value) => {
      setHasSeenWelcome(value === "true");
    });
  }, []);

  // When user becomes authenticated, ensure profile exists and show loading transition
  useEffect(() => {
    if (isAuthenticated && !wasJustAuthenticated) {
      setWasJustAuthenticated(true);
      setShowLoadingTransition(true);
      
      // Ensure user profile exists in Convex
      getOrCreateUser().catch((err) => {
        console.error("Failed to create user profile:", err);
      });
    }
  }, [isAuthenticated, wasJustAuthenticated, getOrCreateUser]);

  const handleWelcomeComplete = async () => {
    await AsyncStorage.setItem(WELCOME_SEEN_KEY, "true");
    setHasSeenWelcome(true);
  };

  const handleLoadingTransitionComplete = useCallback(() => {
    setShowLoadingTransition(false);
  }, []);

  const handleOnboardingComplete = useCallback(() => {
    // User query will automatically refetch and show main app
    // We can also force a re-render by updating state if needed
  }, []);

  // Determine current app state
  const getAppState = (): AppState => {
    console.log("[RootLayoutNav] State check:", {
      isAuthLoading,
      isAuthenticated,
      hasSeenWelcome,
      showLoadingTransition,
      user: user === undefined ? "undefined" : user === null ? "null" : "exists",
      onboardingCompleted: user?.onboardingCompleted,
    });

    // Still loading initial state
    if (isAuthLoading || hasSeenWelcome === null) {
      return "loading";
    }

    // Not authenticated
    if (!isAuthenticated) {
      if (!hasSeenWelcome) {
        return "welcome";
      }
      return "auth";
    }

    // Authenticated - show loading transition first
    if (showLoadingTransition) {
      return "loading_transition";
    }

    // Authenticated - waiting for user data
    if (user === undefined) {
      return "loading";
    }

    // Authenticated but user doesn't exist yet (shouldn't happen, but handle it)
    if (user === null) {
      // Try to create user and show loading
      return "loading";
    }

    // Check onboarding status
    if (!user.onboardingCompleted) {
      return "onboarding";
    }

    // All done - show main app
    return "main";
  };

  const appState = getAppState();
  console.log("[RootLayoutNav] Current app state:", appState);

  switch (appState) {
    case "loading":
      return (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.background }}>
          <Spinner size="lg" />
        </View>
      );
    
    case "welcome":
      return <WelcomeScreen onComplete={handleWelcomeComplete} />;
    
    case "auth":
      return <AuthScreen />;
    
    case "loading_transition":
      return <LoadingTransition onComplete={handleLoadingTransitionComplete} />;
    
    case "onboarding":
      return <OnboardingWizard onComplete={handleOnboardingComplete} userName={user?.name} />;
    
    case "main":
      return <StackLayout />;
  }
}

export default function Layout() {
  return (
    <ConvexBetterAuthProvider client={convex} authClient={authClient}>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: COLORS.background }}>
        <KeyboardProvider>
          <AppThemeProvider>
            <HeroUINativeProvider>
              <ToastProvider>
                <RootLayoutNav />
              </ToastProvider>
            </HeroUINativeProvider>
          </AppThemeProvider>
        </KeyboardProvider>
      </GestureHandlerRootView>
    </ConvexBetterAuthProvider>
  );
}
