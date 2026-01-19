import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import { Pressable, Text, View } from "react-native";

import { COLORS, getContextualPrompts } from "@/lib/colors";

interface ContextualPromptsProps {
  onPromptPress: (coachCategory: string, promptText: string) => void;
}

export function ContextualPrompts({ onPromptPress }: ContextualPromptsProps) {
  const prompts = getContextualPrompts();

  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 16 }}>
      <Text
        style={{
          color: COLORS.muted,
          fontSize: 10,
          letterSpacing: 2,
          textTransform: "uppercase",
          marginLeft: 4,
          marginBottom: 12,
        }}
      >
        Alfred suggests...
      </Text>

      <View style={{ gap: 8 }}>
        {prompts.slice(0, 2).map((prompt, index) => (
          <PromptCard
            key={index}
            icon={prompt.icon}
            text={prompt.text}
            onPress={() => onPromptPress(prompt.coachCategory, prompt.text)}
          />
        ))}
      </View>
    </View>
  );
}

interface PromptCardProps {
  icon: string;
  text: string;
  onPress: () => void;
}

function PromptCard({ icon, text, onPress }: PromptCardProps) {
  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          padding: 16,
          borderRadius: 16,
          backgroundColor: COLORS.card,
          borderWidth: 1,
          borderColor: COLORS.border,
        }}
      >
        <Text style={{ fontSize: 18, marginRight: 12 }}>{icon}</Text>
        <Text
          style={{
            color: COLORS.text,
            fontSize: 14,
            fontWeight: "500",
            flex: 1,
          }}
        >
          {text}
        </Text>
        <Ionicons name="arrow-forward" size={16} color={COLORS.muted} />
      </View>
    </Pressable>
  );
}
