import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { Stack, useRouter } from "expo-router";
import { Spinner } from "heroui-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Design tokens
const COLORS = {
  background: "#111111",
  card: "#121212",
  cardHover: "#1a1a1a",
  border: "rgba(255, 255, 255, 0.05)",
  accent: "#3b82f6",
  success: "#10b981",
  muted: "#71717a",
  mutedDark: "#3f3f46",
  text: "#ffffff",
};

type OnboardingStep = {
  id: string;
  question: string;
  placeholder: string;
  field: "wakeTime" | "fitnessGoal" | "priorities" | "idealMorning";
};

type Message = {
  id: string;
  role: "alfred" | "user";
  content: string;
};

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: "1",
    question: "What time do you typically wake up? This helps me schedule your morning routine at the right time.",
    placeholder: "e.g., 6:30 AM",
    field: "wakeTime",
  },
  {
    id: "2", 
    question: "What's your main fitness goal right now? Are you looking to lose weight, build muscle, maintain health, improve endurance, or just feel better overall?",
    placeholder: "e.g., Build muscle and improve energy",
    field: "fitnessGoal",
  },
  {
    id: "3",
    question: "What are your top 3 priorities in life right now? These help me understand what matters most to you.",
    placeholder: "e.g., Career growth, family time, health",
    field: "priorities",
  },
  {
    id: "4",
    question: "Describe your ideal morning. What would a perfect start to your day look like?",
    placeholder: "e.g., Wake up refreshed, exercise, healthy breakfast...",
    field: "idealMorning",
  },
];

const WELCOME_MESSAGE: Message = {
  id: "welcome",
  role: "alfred",
  content: "Hello! I'm Alfred, your personal life operating system. I'm here to help you build better routines and stay on track with your goals.\n\nLet me ask you a few questions to personalize your experience.",
};

function MessageBubble({ message, isNew = false }: { message: Message; isNew?: boolean }) {
  const isAlfred = message.role === "alfred";
  const opacity = useRef(new Animated.Value(isNew ? 0 : 1)).current;
  const translateY = useRef(new Animated.Value(isNew ? 10 : 0)).current;

  useEffect(() => {
    if (isNew) {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isNew, opacity, translateY]);

  return (
    <Animated.View
      style={{ 
        opacity, 
        transform: [{ translateY }],
        flexDirection: "row",
        justifyContent: isAlfred ? "flex-start" : "flex-end",
        marginBottom: 12,
        paddingHorizontal: 16,
      }}
    >
      {isAlfred && (
        <View style={{ 
          width: 32, 
          height: 32, 
          borderRadius: 16, 
          backgroundColor: `${COLORS.accent}30`,
          alignItems: "center", 
          justifyContent: "center", 
          marginRight: 8,
        }}>
          <Text style={{ fontSize: 14 }}>🎩</Text>
        </View>
      )}
      <View
        style={{
          maxWidth: "80%",
          borderRadius: 20,
          paddingHorizontal: 16,
          paddingVertical: 12,
          backgroundColor: isAlfred ? COLORS.card : COLORS.accent,
          borderBottomLeftRadius: isAlfred ? 4 : 20,
          borderBottomRightRadius: isAlfred ? 20 : 4,
        }}
      >
        <Text style={{ 
          color: isAlfred ? COLORS.text : "#ffffff", 
          lineHeight: 20,
          fontSize: 15,
        }}>
          {message.content}
        </Text>
      </View>
    </Animated.View>
  );
}

function TypingIndicator() {
  const dot1 = useRef(new Animated.Value(0.3)).current;
  const dot2 = useRef(new Animated.Value(0.3)).current;
  const dot3 = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animate = (dot: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0.3,
            duration: 300,
            useNativeDriver: true,
          }),
        ])
      );
    };

    const animations = [animate(dot1, 0), animate(dot2, 150), animate(dot3, 300)];
    animations.forEach((a) => a.start());
    return () => animations.forEach((a) => a.stop());
  }, [dot1, dot2, dot3]);

  return (
    <View style={{ 
      flexDirection: "row", 
      justifyContent: "flex-start", 
      marginBottom: 12, 
      paddingHorizontal: 16,
    }}>
      <View style={{ 
        width: 32, 
        height: 32, 
        borderRadius: 16, 
        backgroundColor: `${COLORS.accent}30`,
        alignItems: "center", 
        justifyContent: "center", 
        marginRight: 8,
      }}>
        <Text style={{ fontSize: 14 }}>🎩</Text>
      </View>
      <View style={{ 
        backgroundColor: COLORS.card, 
        borderRadius: 20, 
        borderBottomLeftRadius: 4,
        paddingHorizontal: 16, 
        paddingVertical: 12,
      }}>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Animated.View 
            style={{ 
              width: 8, 
              height: 8, 
              borderRadius: 4, 
              backgroundColor: COLORS.accent,
              opacity: dot1,
            }} 
          />
          <Animated.View 
            style={{ 
              width: 8, 
              height: 8, 
              borderRadius: 4, 
              backgroundColor: COLORS.accent,
              opacity: dot2,
            }} 
          />
          <Animated.View 
            style={{ 
              width: 8, 
              height: 8, 
              borderRadius: 4, 
              backgroundColor: COLORS.accent,
              opacity: dot3,
            }} 
          />
        </View>
      </View>
    </View>
  );
}

// Parse wake time from user input
function parseWakeTime(input: string): string {
  const lowerInput = input.toLowerCase().trim();
  
  // Try to extract time patterns
  const timeMatch = lowerInput.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (timeMatch) {
    let hours = parseInt(timeMatch[1], 10);
    const minutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const period = timeMatch[3]?.toLowerCase();

    if (period === "pm" && hours !== 12) hours += 12;
    if (period === "am" && hours === 12) hours = 0;

    // If no period specified and hours <= 6, assume PM (e.g., "6" -> 6 PM)
    // If hours > 6 and <= 12, assume AM for wake times
    if (!period) {
      if (hours >= 1 && hours <= 6) hours += 0; // Keep as-is (assume AM for wake times)
    }

    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
  }

  return "06:00"; // Default
}

// Parse fitness goal from user input
function parseFitnessGoal(input: string): "lose_weight" | "build_muscle" | "maintain" | "general_health" | "endurance" {
  const lowerInput = input.toLowerCase();
  
  if (lowerInput.includes("lose") || lowerInput.includes("weight loss") || lowerInput.includes("slim")) {
    return "lose_weight";
  }
  if (lowerInput.includes("muscle") || lowerInput.includes("strength") || lowerInput.includes("bulk") || lowerInput.includes("gain")) {
    return "build_muscle";
  }
  if (lowerInput.includes("maintain") || lowerInput.includes("keep") || lowerInput.includes("stay")) {
    return "maintain";
  }
  if (lowerInput.includes("endurance") || lowerInput.includes("cardio") || lowerInput.includes("run") || lowerInput.includes("stamina")) {
    return "endurance";
  }
  
  return "general_health";
}

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList>(null);

  // State
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Collected data
  const [responses, setResponses] = useState<Record<string, string>>({});

  // Queries & Mutations
  const user = useQuery(api.users.getCurrentUser);
  const getOrCreateUser = useMutation(api.users.getOrCreateCurrentUser);
  const completeOnboarding = useMutation(api.users.completeOnboarding);
  const upsertPreferences = useMutation(api.userPreferences.upsert);
  const seedRoutines = useMutation(api.routines.seedDefaults);

  // Add first question after welcome message
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsTyping(true);
      setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: `question-${ONBOARDING_STEPS[0].id}`,
            role: "alfred",
            content: ONBOARDING_STEPS[0].question,
          },
        ]);
        setIsTyping(false);
      }, 1000);
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  // Scroll to bottom when messages change
  useEffect(() => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages.length, isTyping]);

  const handleSend = useCallback(async () => {
    if (!inputText.trim() || isTyping || isSaving) return;

    const userMessage = inputText.trim();
    setInputText("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Add user message
    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: "user", content: userMessage },
    ]);

    // Store response
    const currentStep = ONBOARDING_STEPS[currentStepIndex];
    setResponses((prev) => ({ ...prev, [currentStep.field]: userMessage }));

    // Check if there are more questions
    if (currentStepIndex < ONBOARDING_STEPS.length - 1) {
      setIsTyping(true);
      setTimeout(() => {
        const nextStep = ONBOARDING_STEPS[currentStepIndex + 1];
        setMessages((prev) => [
          ...prev,
          {
            id: `question-${nextStep.id}`,
            role: "alfred",
            content: nextStep.question,
          },
        ]);
        setCurrentStepIndex((prev) => prev + 1);
        setIsTyping(false);
      }, 1000);
    } else {
      // All questions answered - save and complete
      setIsTyping(true);
      setTimeout(async () => {
        setMessages((prev) => [
          ...prev,
          {
            id: "complete",
            role: "alfred",
            content: "Perfect! I have everything I need to set up your personalized routines. Let me get that ready for you...",
          },
        ]);
        setIsTyping(false);
        setIsSaving(true);

        try {
          // Ensure user exists
          let currentUser = user;
          if (!currentUser) {
            currentUser = await getOrCreateUser();
          }

          if (currentUser) {
            // Parse responses
            const wakeTime = parseWakeTime(responses.wakeTime || userMessage);
            const fitnessGoal = parseFitnessGoal(responses.fitnessGoal || "");

            // Save preferences
            await upsertPreferences({
              wakeTime,
              fitnessGoal,
              timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York",
            });

            // Seed default routines based on wake time
            await seedRoutines({ wakeTime });

            // Mark onboarding as complete (with limited context from chat flow)
            await completeOnboarding({});

            // Success message
            setTimeout(() => {
              setMessages((prev) => [
                ...prev,
                {
                  id: "success",
                  role: "alfred",
                  content: "All set! I've created your personalized morning, workout, and evening routines. You can view and customize them anytime.\n\nLet's make today count.",
                },
              ]);
              
              // Navigate after a short delay
              setTimeout(() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                router.replace("/(tabs)");
              }, 2000);
            }, 1500);
          }
        } catch (error) {
          console.error("Failed to save onboarding:", error);
          setMessages((prev) => [
            ...prev,
            {
              id: "error",
              role: "alfred",
              content: "Hmm, something went wrong. Let me try that again...",
            },
          ]);
        } finally {
          setIsSaving(false);
        }
      }, 1000);
    }
  }, [inputText, currentStepIndex, responses, isTyping, isSaving, user, getOrCreateUser, upsertPreferences, seedRoutines, router]);

  const currentStep = ONBOARDING_STEPS[currentStepIndex];
  const progress = ((currentStepIndex + 1) / (ONBOARDING_STEPS.length + 1)) * 100;

  if (user === undefined) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, alignItems: "center", justifyContent: "center" }}>
        <Spinner size="lg" />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: "Setup Alfred",
          headerStyle: { backgroundColor: COLORS.background },
          headerTintColor: COLORS.text,
          headerLeft: () => (
            <Pressable onPress={() => router.back()} style={{ marginRight: 16 }}>
              <Ionicons name="close" size={24} color={COLORS.text} />
            </Pressable>
          ),
        }}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1, backgroundColor: COLORS.background }}
        keyboardVerticalOffset={100}
      >
        {/* Progress bar */}
        <View style={{ height: 4, backgroundColor: COLORS.mutedDark }}>
          <View
            style={{ 
              height: "100%", 
              backgroundColor: COLORS.accent,
              width: `${progress}%`,
            }}
          />
        </View>

        {/* Messages */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <MessageBubble
              message={item}
              isNew={index === messages.length - 1}
            />
          )}
          contentContainerStyle={{
            paddingTop: 16,
            paddingBottom: 16,
            flexGrow: 1,
          }}
          ListFooterComponent={isTyping ? <TypingIndicator /> : null}
          showsVerticalScrollIndicator={false}
        />

        {/* Input */}
        <View
          style={{ 
            backgroundColor: COLORS.card,
            borderTopWidth: 1,
            borderTopColor: COLORS.border,
            paddingBottom: insets.bottom || 8,
          }}
        >
          <View style={{ 
            flexDirection: "row", 
            alignItems: "flex-end", 
            paddingHorizontal: 16, 
            paddingVertical: 8, 
            gap: 8,
          }}>
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder={currentStep?.placeholder || "Type your response..."}
              placeholderTextColor={COLORS.mutedDark}
              multiline
              maxLength={500}
              style={{
                flex: 1,
                color: COLORS.text,
                backgroundColor: COLORS.background,
                borderRadius: 20,
                paddingHorizontal: 16,
                paddingVertical: 12,
                maxHeight: 128,
                minHeight: 44,
                fontSize: 15,
              }}
              editable={!isTyping && !isSaving}
              onSubmitEditing={handleSend}
            />
            <Pressable
              onPress={handleSend}
              disabled={!inputText.trim() || isTyping || isSaving}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: inputText.trim() && !isTyping && !isSaving 
                  ? COLORS.accent 
                  : COLORS.mutedDark,
              }}
            >
              {isSaving ? (
                <Spinner size="sm" />
              ) : (
                <Ionicons
                  name="send"
                  size={20}
                  color={inputText.trim() && !isTyping ? "#fff" : COLORS.muted}
                />
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </>
  );
}
