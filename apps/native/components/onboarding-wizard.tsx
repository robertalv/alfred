import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Design tokens
const COLORS = {
  background: "#111111",
  card: "#1a1a1a",
  border: "rgba(255, 255, 255, 0.1)",
  accent: "#3b82f6",
  accentDim: "rgba(59, 130, 246, 0.15)",
  success: "#10b981",
  muted: "#71717a",
  mutedDark: "#3f3f46",
  text: "#ffffff",
};

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// Communication style options
const COMMUNICATION_STYLES = [
  { id: "direct", label: "Direct", description: "Straight to the point, no fluff", icon: "arrow-forward" },
  { id: "encouraging", label: "Encouraging", description: "Supportive and motivating", icon: "heart" },
  { id: "socratic", label: "Socratic", description: "Questions that make you think", icon: "help-circle" },
  { id: "analytical", label: "Analytical", description: "Data-driven and logical", icon: "analytics" },
] as const;

// Predefined values to choose from
const VALUE_OPTIONS = [
  "Family", "Health", "Career", "Growth", "Freedom", 
  "Creativity", "Security", "Adventure", "Balance", "Impact",
  "Learning", "Relationships", "Integrity", "Success", "Peace",
];

// Fitness goal options
const FITNESS_GOALS = [
  { id: "lose_weight", label: "Lose Weight", icon: "trending-down" },
  { id: "build_muscle", label: "Build Muscle", icon: "barbell" },
  { id: "maintain", label: "Maintain Health", icon: "shield-checkmark" },
  { id: "endurance", label: "Build Endurance", icon: "fitness" },
  { id: "general_health", label: "Feel Better", icon: "happy" },
] as const;

type OnboardingStep = {
  id: string;
  title: string;
  subtitle: string;
  type: "text" | "select" | "multiselect" | "time" | "textarea";
  field: string;
  placeholder?: string;
  options?: readonly { id: string; label: string; description?: string; icon?: string }[];
  maxSelect?: number;
};

// Name step (shown only if user doesn't have a name from OAuth)
const NAME_STEP: OnboardingStep = {
  id: "name",
  title: "What should we call you?",
  subtitle: "This is how Alfred will greet you",
  type: "text",
  field: "name",
  placeholder: "Your name",
};

// Base onboarding steps (always shown)
const BASE_ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: "role",
    title: "What's your current role?",
    subtitle: "This helps Alfred understand your context",
    type: "text",
    field: "role",
    placeholder: "e.g., Software Engineer, Student, Entrepreneur",
  },
  {
    id: "values",
    title: "What matters most to you?",
    subtitle: "Select up to 5 core values",
    type: "multiselect",
    field: "values",
    options: VALUE_OPTIONS.map(v => ({ id: v.toLowerCase(), label: v })),
    maxSelect: 5,
  },
  {
    id: "goals",
    title: "What are your main goals?",
    subtitle: "What do you want to achieve in the next 6-12 months?",
    type: "textarea",
    field: "goals",
    placeholder: "e.g., Get promoted, run a marathon, launch my side project...",
  },
  {
    id: "communication",
    title: "How should Alfred communicate?",
    subtitle: "Choose your preferred coaching style",
    type: "select",
    field: "communicationStyle",
    options: COMMUNICATION_STYLES,
  },
  {
    id: "wakeTime",
    title: "When do you wake up?",
    subtitle: "Alfred will schedule your routines accordingly",
    type: "time",
    field: "wakeTime",
    placeholder: "6:30 AM",
  },
  {
    id: "fitness",
    title: "What's your fitness goal?",
    subtitle: "Alfred will tailor workout recommendations",
    type: "select",
    field: "fitnessGoal",
    options: FITNESS_GOALS,
  },
];

type OnboardingWizardProps = {
  onComplete: () => void;
  userName?: string | null; // Pass from layout if user already has a name
};

export function OnboardingWizard({ onComplete, userName }: OnboardingWizardProps) {
  const insets = useSafeAreaInsets();
  const [currentStep, setCurrentStep] = useState(0);
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  
  // Animations
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  
  // Success screen animations
  const successFadeAnim = useRef(new Animated.Value(0)).current;
  const successScaleAnim = useRef(new Animated.Value(0.5)).current;
  const checkmarkRotateAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Mutations
  const getOrCreateUser = useMutation(api.users.getOrCreateCurrentUser);
  const updateCurrentUserName = useMutation(api.users.updateCurrentUserName);
  const completeOnboarding = useMutation(api.users.completeOnboarding);
  const upsertPreferences = useMutation(api.userPreferences.upsert);
  const seedRoutines = useMutation(api.routines.seedDefaults);

  // Success screen animation
  useEffect(() => {
    if (showSuccess) {
      // Animate in the success screen
      Animated.parallel([
        Animated.timing(successFadeAnim, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.spring(successScaleAnim, {
          toValue: 1,
          friction: 6,
          tension: 100,
          useNativeDriver: true,
        }),
        Animated.timing(checkmarkRotateAnim, {
          toValue: 1,
          duration: 600,
          easing: Easing.out(Easing.back(1.5)),
          useNativeDriver: true,
        }),
      ]).start(() => {
        // Start pulse animation
        Animated.loop(
          Animated.sequence([
            Animated.timing(pulseAnim, {
              toValue: 1.1,
              duration: 800,
              useNativeDriver: true,
            }),
            Animated.timing(pulseAnim, {
              toValue: 1,
              duration: 800,
              useNativeDriver: true,
            }),
          ])
        ).start();
      });

      // After 2 seconds, transition to main app
      const timer = setTimeout(() => {
        onComplete();
      }, 2000);

      return () => clearTimeout(timer);
    }
  }, [showSuccess, successFadeAnim, successScaleAnim, checkmarkRotateAnim, pulseAnim, onComplete]);

  // Determine which steps to show based on whether user has a valid name
  // Empty string or undefined requires the name step
  const needsName = !userName || userName.trim() === "";
  const steps = useMemo(() => {
    if (needsName) {
      return [NAME_STEP, ...BASE_ONBOARDING_STEPS];
    }
    return BASE_ONBOARDING_STEPS;
  }, [needsName]);

  // Ensure currentStep is within bounds
  const safeCurrentStep = Math.min(currentStep, steps.length - 1);
  const step = steps[safeCurrentStep];
  const progress = ((safeCurrentStep + 1) / steps.length) * 100;

  // Safety check - if step is still undefined, show loading
  if (!step) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: COLORS.muted }}>Loading...</Text>
      </View>
    );
  }

  const animateTransition = useCallback((direction: "next" | "prev", callback: () => void) => {
    const slideOut = direction === "next" ? -30 : 30;
    const slideIn = direction === "next" ? 30 : -30;

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: slideOut,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(() => {
      callback();
      slideAnim.setValue(slideIn);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    });
  }, [fadeAnim, slideAnim]);

  const handleNext = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (currentStep < steps.length - 1) {
      animateTransition("next", () => {
        setCurrentStep(prev => prev + 1);
      });
    } else {
      // Final step - save and complete
      setIsSaving(true);
      try {
        // Ensure user exists
        await getOrCreateUser();

        // If user entered a name, save it
        if (responses.name) {
          await updateCurrentUserName({ name: responses.name });
        }

        // Parse wake time
        const wakeTimeInput = responses.wakeTime || "6:30 AM";
        const wakeTime = parseWakeTime(wakeTimeInput);

        // Save preferences
        await upsertPreferences({
          wakeTime,
          fitnessGoal: responses.fitnessGoal || "general_health",
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York",
        });

        // Seed default routines
        await seedRoutines({ wakeTime });

        // Mark onboarding complete and save personal context
        await completeOnboarding({
          role: responses.role || undefined,
          values: responses.values || undefined,
          goals: responses.goals || undefined,
          communicationStyle: responses.communicationStyle || undefined,
        });

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        
        // Show success screen instead of immediately completing
        setShowSuccess(true);
      } catch (error) {
        console.error("Failed to complete onboarding:", error);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } finally {
        setIsSaving(false);
      }
    }
  }, [currentStep, steps.length, responses, animateTransition, getOrCreateUser, updateCurrentUserName, upsertPreferences, seedRoutines, completeOnboarding, onComplete]);

  const handleBack = useCallback(() => {
    if (currentStep > 0) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      animateTransition("prev", () => {
        setCurrentStep(prev => prev - 1);
      });
    }
  }, [currentStep, animateTransition]);

  const updateResponse = useCallback((field: string, value: any) => {
    setResponses(prev => ({ ...prev, [field]: value }));
  }, []);

  const toggleMultiSelect = useCallback((field: string, id: string, maxSelect: number) => {
    setResponses(prev => {
      const current = prev[field] || [];
      if (current.includes(id)) {
        return { ...prev, [field]: current.filter((v: string) => v !== id) };
      }
      if (current.length >= maxSelect) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return prev;
      }
      return { ...prev, [field]: [...current, id] };
    });
  }, []);

  const canProceed = useCallback(() => {
    const value = responses[step.field];
    if (step.type === "multiselect") {
      return Array.isArray(value) && value.length > 0;
    }
    if (step.type === "select") {
      return !!value;
    }
    if (step.type === "text" || step.type === "textarea" || step.type === "time") {
      return typeof value === "string" && value.trim().length > 0;
    }
    return true;
  }, [step, responses]);

  const renderStepContent = () => {
    switch (step.type) {
      case "text":
      case "time":
        return (
          <View style={{ marginTop: 32 }}>
            <TextInput
              value={responses[step.field] || ""}
              onChangeText={(text) => updateResponse(step.field, text)}
              placeholder={step.placeholder}
              placeholderTextColor={COLORS.mutedDark}
              style={{
                backgroundColor: COLORS.card,
                borderRadius: 16,
                paddingHorizontal: 20,
                paddingVertical: 18,
                fontSize: 18,
                color: COLORS.text,
                borderWidth: 1,
                borderColor: COLORS.border,
                textAlign: "center",
              }}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => canProceed() && handleNext()}
            />
          </View>
        );

      case "textarea":
        return (
          <View style={{ marginTop: 32 }}>
            <TextInput
              value={responses[step.field] || ""}
              onChangeText={(text) => updateResponse(step.field, text)}
              placeholder={step.placeholder}
              placeholderTextColor={COLORS.mutedDark}
              multiline
              numberOfLines={4}
              style={{
                backgroundColor: COLORS.card,
                borderRadius: 16,
                paddingHorizontal: 20,
                paddingVertical: 18,
                fontSize: 16,
                color: COLORS.text,
                borderWidth: 1,
                borderColor: COLORS.border,
                minHeight: 120,
                textAlignVertical: "top",
              }}
              autoFocus
            />
          </View>
        );

      case "select":
        return (
          <ScrollView 
            style={{ marginTop: 24, flex: 1 }} 
            contentContainerStyle={{ paddingBottom: 16 }}
            showsVerticalScrollIndicator={false}
          >
            {step.options?.map((option) => {
              const isSelected = responses[step.field] === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    updateResponse(step.field, option.id);
                  }}
                  style={{
                    backgroundColor: isSelected ? COLORS.accentDim : COLORS.card,
                    borderRadius: 16,
                    paddingHorizontal: 20,
                    paddingVertical: 16,
                    marginBottom: 12,
                    borderWidth: 2,
                    borderColor: isSelected ? COLORS.accent : COLORS.border,
                    flexDirection: "row",
                    alignItems: "center",
                  }}
                >
                  {option.icon && (
                    <View style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: isSelected ? COLORS.accent : COLORS.mutedDark,
                      alignItems: "center",
                      justifyContent: "center",
                      marginRight: 16,
                    }}>
                      <Ionicons 
                        name={option.icon as any} 
                        size={22} 
                        color={isSelected ? "#fff" : COLORS.muted} 
                      />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={{ 
                      color: COLORS.text, 
                      fontSize: 17, 
                      fontWeight: "600",
                    }}>
                      {option.label}
                    </Text>
                    {option.description && (
                      <Text style={{ 
                        color: COLORS.muted, 
                        fontSize: 14, 
                        marginTop: 2,
                      }}>
                        {option.description}
                      </Text>
                    )}
                  </View>
                  {isSelected && (
                    <Ionicons name="checkmark-circle" size={24} color={COLORS.accent} />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        );

      case "multiselect":
        const selected = responses[step.field] || [];
        return (
          <View style={{ marginTop: 24 }}>
            <Text style={{ 
              color: COLORS.muted, 
              fontSize: 14, 
              marginBottom: 16,
              textAlign: "center",
            }}>
              {selected.length} of {step.maxSelect} selected
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10 }}>
              {step.options?.map((option) => {
                const isSelected = selected.includes(option.id);
                return (
                  <Pressable
                    key={option.id}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      toggleMultiSelect(step.field, option.id, step.maxSelect || 5);
                    }}
                    style={{
                      backgroundColor: isSelected ? COLORS.accent : COLORS.card,
                      borderRadius: 20,
                      paddingHorizontal: 18,
                      paddingVertical: 12,
                      borderWidth: 1,
                      borderColor: isSelected ? COLORS.accent : COLORS.border,
                    }}
                  >
                    <Text style={{ 
                      color: isSelected ? "#fff" : COLORS.text, 
                      fontSize: 15,
                      fontWeight: isSelected ? "600" : "400",
                    }}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );

      default:
        return null;
    }
  };

  // Success screen
  if (showSuccess) {
    const checkmarkRotation = checkmarkRotateAnim.interpolate({
      inputRange: [0, 1],
      outputRange: ['-180deg', '0deg'],
    });

    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background }}>
        <Animated.View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 40,
            opacity: successFadeAnim,
          }}
        >
          {/* Animated checkmark circle */}
          <Animated.View
            style={{
              transform: [
                { scale: successScaleAnim },
                { scale: pulseAnim },
              ],
            }}
          >
            <View
              style={{
                width: 120,
                height: 120,
                borderRadius: 60,
                backgroundColor: COLORS.success,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: COLORS.success,
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.4,
                shadowRadius: 20,
                elevation: 10,
              }}
            >
              <Animated.View
                style={{
                  transform: [{ rotate: checkmarkRotation }],
                }}
              >
                <Ionicons name="checkmark" size={60} color="#fff" />
              </Animated.View>
            </View>
          </Animated.View>

          {/* Success text */}
          <Animated.View
            style={{
              marginTop: 40,
              opacity: successFadeAnim,
              transform: [{ scale: successScaleAnim }],
            }}
          >
            <Text
              style={{
                fontSize: 32,
                fontWeight: "700",
                color: COLORS.text,
                textAlign: "center",
                marginBottom: 12,
              }}
            >
              You're all set!
            </Text>
            <Text
              style={{
                fontSize: 17,
                color: COLORS.muted,
                textAlign: "center",
                lineHeight: 24,
              }}
            >
              Alfred is ready to help you{"\n"}become your best self
            </Text>
          </Animated.View>

          {/* Alfred logo */}
          <Animated.View
            style={{
              position: "absolute",
              bottom: insets.bottom + 40,
              opacity: successFadeAnim,
            }}
          >
            <Image
              source={require("@/assets/logo-white.png")}
              style={{ width: 40, height: 40, resizeMode: "contain", opacity: 0.5 }}
            />
          </Animated.View>
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View style={{ 
          paddingTop: insets.top + 12,
          paddingHorizontal: 20,
          flexDirection: "row",
          alignItems: "center",
        }}>
          {currentStep > 0 ? (
            <Pressable 
              onPress={handleBack}
              style={{ 
                width: 44, 
                height: 44, 
                alignItems: "center", 
                justifyContent: "center",
              }}
            >
              <Ionicons name="arrow-back" size={24} color={COLORS.text} />
            </Pressable>
          ) : (
            <View style={{ width: 44 }} />
          )}
          <View style={{ flex: 1, alignItems: "center" }}>
            <Image
              source={require("@/assets/logo-white.png")}
              style={{ width: 32, height: 32, resizeMode: "contain" }}
            />
          </View>
          <View style={{ width: 44 }} />
        </View>

        {/* Progress bar */}
        <View style={{ 
          height: 4, 
          backgroundColor: COLORS.mutedDark, 
          marginHorizontal: 20,
          marginTop: 20,
          borderRadius: 2,
          overflow: "hidden",
        }}>
          <Animated.View
            style={{
              height: "100%",
              backgroundColor: COLORS.accent,
              width: `${progress}%`,
              borderRadius: 2,
            }}
          />
        </View>

        {/* Step indicator */}
        <Text style={{ 
          color: COLORS.muted, 
          fontSize: 13, 
          textAlign: "center", 
          marginTop: 16,
          letterSpacing: 1,
        }}>
          STEP {currentStep + 1} OF {steps.length}
        </Text>

        {/* Content */}
        <Animated.View 
          style={{ 
            flex: 1, 
            paddingHorizontal: 24,
            opacity: fadeAnim,
            transform: [{ translateX: slideAnim }],
          }}
        >
          <View style={{ marginTop: 40 }}>
            <Text style={{ 
              color: COLORS.text, 
              fontSize: 28, 
              fontWeight: "700",
              textAlign: "center",
              lineHeight: 36,
            }}>
              {step.title}
            </Text>
            <Text style={{ 
              color: COLORS.muted, 
              fontSize: 16, 
              textAlign: "center",
              marginTop: 12,
            }}>
              {step.subtitle}
            </Text>
          </View>

          <View style={{ flex: 1, justifyContent: "flex-start" }}>
            {renderStepContent()}
          </View>
        </Animated.View>

        {/* Footer */}
        <View style={{ 
          paddingHorizontal: 24, 
          paddingBottom: insets.bottom + 16,
          paddingTop: 16,
        }}>
          <Pressable
            onPress={handleNext}
            disabled={!canProceed() || isSaving}
            style={{
              backgroundColor: canProceed() && !isSaving ? COLORS.accent : COLORS.mutedDark,
              borderRadius: 16,
              paddingVertical: 18,
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
            }}
          >
            <Text style={{ 
              color: canProceed() && !isSaving ? "#fff" : COLORS.muted, 
              fontSize: 17, 
              fontWeight: "600",
              marginRight: 8,
            }}>
              {isSaving 
                ? "Setting up..." 
                : currentStep === steps.length - 1 
                  ? "Get Started" 
                  : "Continue"
              }
            </Text>
            {!isSaving && (
              <Ionicons 
                name={currentStep === steps.length - 1 ? "checkmark" : "arrow-forward"} 
                size={20} 
                color={canProceed() ? "#fff" : COLORS.muted} 
              />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

// Parse wake time from user input
function parseWakeTime(input: string): string {
  const lowerInput = input.toLowerCase().trim();
  
  const timeMatch = lowerInput.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (timeMatch) {
    let hours = parseInt(timeMatch[1], 10);
    const minutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const period = timeMatch[3]?.toLowerCase();

    if (period === "pm" && hours !== 12) hours += 12;
    if (period === "am" && hours === 12) hours = 0;

    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
  }

  return "06:00";
}
