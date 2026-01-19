import { api } from "@alfred/backend/convex/_generated/api";
import type { Doc } from "@alfred/backend/convex/_generated/dataModel";
import type { ConversationWithCoach } from "@alfred/backend/convex/conversations";
import { useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useRouter, type Href } from "expo-router";
import React, { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authClient } from "@/lib/auth-client";
import { COLORS } from "@/lib/colors";

// Import Today view components
import { CoachesCarousel } from "@/components/today/coaches-carousel";
import { ContextualPrompts } from "@/components/today/contextual-prompts";
import {
  GreetingHeader,
  ProfileModal,
} from "@/components/today/greeting-header";
import {
  InsightsSummary,
  InsightsSummarySkeleton,
} from "@/components/today/insights-summary";
import { TodayQuickActions } from "@/components/today/quick-actions";
import { RecentChats } from "@/components/today/recent-chats";

type Coach = Doc<"coaches">;

function TodayScreen() {
  const router = useRouter();
  const [showProfile, setShowProfile] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  console.log("[TodayScreen] Rendering...");

  // User data
  const user = useQuery(api.users.getCurrentUser);
  console.log("[TodayScreen] User:", user === undefined ? "loading" : user === null ? "null" : user.name);

  // Coaches data
  const coaches = useQuery(api.coaches.listDefault);

  // Conversations data (recent chats)
  const conversations = useQuery(
    api.conversations.list,
    user?._id ? { userId: user._id, limit: 10 } : "skip"
  );

  // Insights/streak data
  const weeklyStats = useQuery(
    api.insights.getWeeklyStats,
    user?._id ? { userId: user._id } : "skip"
  );
  const streakData = useQuery(
    api.users.getStreak,
    user?._id ? { userId: user._id } : "skip"
  );

  // Handle refresh
  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    // The queries will automatically refresh when components re-render
    // Add a small delay to show the refresh indicator
    setTimeout(() => setRefreshing(false), 1000);
  }, []);

  // Navigation handlers
  const handleCoachPress = (coach: Coach) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Navigate with coach ID - the chat screen will create/get the conversation
    router.push(`/chat/${coach._id}` as Href);
  };

  const handleConversationPress = (conversation: ConversationWithCoach) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Navigate with coach ID - the chat screen expects a coach ID
    router.push(`/chat/${conversation.coachId}` as Href);
  };

  const handlePromptPress = (
    coachCategory: string,
    _promptText: string
  ) => {
    if (!coaches) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Find the coach matching the category
    const targetCoach = coaches.find((c) => c.category === coachCategory);
    if (targetCoach) {
      // Navigate with coach ID - the chat screen will create/get the conversation
      router.push(`/chat/${targetCoach._id}` as Href);
    }
  };

  const handleTalkPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push("/(tabs)/alfred" as Href);
  };

  const handleRoutinesPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/(tabs)/routines" as Href);
  };

  const handlePlanPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/(tabs)/plan" as Href);
  };

  const handleProfilePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowProfile(true);
  };

  const handleSignOut = async () => {
    await authClient.signOut();
  };

  const handleViewAllChats = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Navigate to a chats list screen if available
    router.push("/(tabs)/alfred" as Href);
  };

  const handleInsightsPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Navigate to insights screen if available
    // For now, go to plan which might show insights
    router.push("/(tabs)/plan" as Href);
  };

  const userName = user?.name?.split(" ")[0] || "there";

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        {/* Greeting Header */}
        <GreetingHeader
          userName={userName}
          onProfilePress={handleProfilePress}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          style={{ flex: 1, backgroundColor: COLORS.background }}
          contentContainerStyle={{
            backgroundColor: COLORS.background,
            paddingBottom: 32,
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.accent}
            />
          }
        >
          {/* Quick Actions - Talk, Routines, Plan */}
          <TodayQuickActions
            onTalkPress={handleTalkPress}
            onRoutinesPress={handleRoutinesPress}
            onPlanPress={handlePlanPress}
          />

          {/* Coaches Carousel */}
          <CoachesCarousel coaches={coaches} onCoachPress={handleCoachPress} />

          {/* Contextual Prompts */}
          <ContextualPrompts onPromptPress={handlePromptPress} />

          {/* Insights Summary */}
          {weeklyStats && streakData ? (
            <InsightsSummary
              insightsThisWeek={weeklyStats.insightsThisWeek}
              goalsInProgress={weeklyStats.goalsInProgress}
              currentStreak={streakData.currentStreak}
              onPress={handleInsightsPress}
            />
          ) : user?._id ? (
            <InsightsSummarySkeleton />
          ) : null}

          {/* Recent Chats */}
          <RecentChats
            conversations={conversations}
            onConversationPress={handleConversationPress}
            onViewAllPress={handleViewAllChats}
          />
        </ScrollView>
      </SafeAreaView>

      {/* Profile Modal */}
      <ProfileModal
        visible={showProfile}
        onClose={() => setShowProfile(false)}
        user={user ? { name: user.name, email: user.email } : null}
        onSignOut={handleSignOut}
      />
    </View>
  );
}

export default function TodayScreenWrapper() {
  return <TodayScreen />;
}
