import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS, formatDate, getGreeting } from "@/lib/colors";

interface GreetingHeaderProps {
  userName: string;
  sessionsThisWeek?: number;
  weather?: {
    temp: number;
    condition: string;
  };
  onProfilePress: () => void;
}

export function GreetingHeader({
  userName,
  sessionsThisWeek = 0,
  weather,
  onProfilePress,
}: GreetingHeaderProps) {
  const greeting = getGreeting();

  return (
    <View style={{ paddingHorizontal: 20, paddingVertical: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: COLORS.muted,
              fontSize: 10,
              letterSpacing: 2,
              textTransform: "uppercase",
            }}
          >
            {formatDate()}
          </Text>
          <Text
            style={{
              color: COLORS.text,
              fontSize: 26,
              fontWeight: "700",
              marginTop: 4,
            }}
          >
            {greeting}, {userName}
          </Text>
          {sessionsThisWeek > 0 && (
            <Text
              style={{
                color: COLORS.textSecondary,
                fontSize: 13,
                marginTop: 4,
              }}
            >
              {sessionsThisWeek} coaching session{sessionsThisWeek !== 1 ? "s" : ""} this week
            </Text>
          )}
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          {weather && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 16,
                backgroundColor: COLORS.card,
                borderWidth: 1,
                borderColor: COLORS.border,
              }}
            >
              <Ionicons
                name={getWeatherIcon(weather.condition)}
                size={18}
                color={COLORS.text}
              />
              <Text
                style={{ color: COLORS.text, marginLeft: 6, fontWeight: "600" }}
              >
                {Math.round(weather.temp)}°
              </Text>
            </View>
          )}

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onProfilePress();
            }}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: COLORS.card,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Ionicons name="person-outline" size={18} color={COLORS.text} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// Weather icon mapping
function getWeatherIcon(condition: string): keyof typeof Ionicons.glyphMap {
  const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
    sunny: "sunny",
    cloudy: "cloudy",
    rainy: "rainy",
    stormy: "thunderstorm",
    snowy: "snow",
    clear: "moon",
  };
  return icons[condition] || "partly-sunny";
}

// Profile Modal Component
interface ProfileModalProps {
  visible: boolean;
  onClose: () => void;
  user: {
    name?: string;
    email?: string;
  } | null;
  onSignOut: () => void;
}

export function ProfileModal({
  visible,
  onClose,
  user,
  onSignOut,
}: ProfileModalProps) {
  const handleSignOut = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await onSignOut();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: COLORS.background }}>
        <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 20,
              paddingVertical: 16,
              borderBottomWidth: 1,
              borderBottomColor: COLORS.border,
            }}
          >
            <Text
              style={{ color: COLORS.text, fontSize: 18, fontWeight: "600" }}
            >
              Profile
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={COLORS.text} />
            </Pressable>
          </View>

          {/* Profile Content */}
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 20 }}
          >
            {/* Avatar */}
            <View style={{ alignItems: "center", marginBottom: 32 }}>
              <View
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: 48,
                  backgroundColor: COLORS.accent,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 16,
                }}
              >
                <Text
                  style={{ color: "#fff", fontSize: 36, fontWeight: "700" }}
                >
                  {user?.name?.charAt(0)?.toUpperCase() || "U"}
                </Text>
              </View>
              <Text
                style={{
                  color: COLORS.text,
                  fontSize: 24,
                  fontWeight: "600",
                }}
              >
                {user?.name || "User"}
              </Text>
              <Text
                style={{ color: COLORS.muted, fontSize: 14, marginTop: 4 }}
              >
                {user?.email || ""}
              </Text>
            </View>

            {/* Menu Items */}
            <View
              style={{
                backgroundColor: COLORS.card,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: COLORS.border,
                overflow: "hidden",
              }}
            >
              <Pressable
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 20,
                  paddingVertical: 16,
                  borderBottomWidth: 1,
                  borderBottomColor: COLORS.border,
                }}
              >
                <Ionicons
                  name="settings-outline"
                  size={22}
                  color={COLORS.text}
                />
                <Text
                  style={{
                    color: COLORS.text,
                    fontSize: 16,
                    marginLeft: 12,
                    flex: 1,
                  }}
                >
                  Settings
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={COLORS.muted}
                />
              </Pressable>

              <Pressable
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 20,
                  paddingVertical: 16,
                  borderBottomWidth: 1,
                  borderBottomColor: COLORS.border,
                }}
              >
                <Ionicons
                  name="notifications-outline"
                  size={22}
                  color={COLORS.text}
                />
                <Text
                  style={{
                    color: COLORS.text,
                    fontSize: 16,
                    marginLeft: 12,
                    flex: 1,
                  }}
                >
                  Notifications
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={COLORS.muted}
                />
              </Pressable>

              <Pressable
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 20,
                  paddingVertical: 16,
                }}
                onPress={handleSignOut}
              >
                <Ionicons
                  name="log-out-outline"
                  size={22}
                  color={COLORS.error}
                />
                <Text
                  style={{ color: COLORS.error, fontSize: 16, marginLeft: 12 }}
                >
                  Sign Out
                </Text>
              </Pressable>
            </View>
          </ScrollView>

          {/* Footer */}
          <View style={{ paddingHorizontal: 20, paddingBottom: 32 }}>
            <Text
              style={{
                color: COLORS.mutedDark,
                fontSize: 12,
                textAlign: "center",
              }}
            >
              Alfred v1.0.0
            </Text>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
