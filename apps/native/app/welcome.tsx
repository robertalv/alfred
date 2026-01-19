import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  FlatList,
  Image,
  Platform,
  Pressable,
  Text,
  View,
  ViewToken,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const COLORS = {
  background: "#111111",
  card: "#1a1a1a",
  border: "rgba(255, 255, 255, 0.1)",
  borderLight: "rgba(255, 255, 255, 0.2)",
  accent: "#3b82f6",
  accentDim: "rgba(59, 130, 246, 0.2)",
  text: "#ffffff",
  muted: "#71717a",
};

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// Coach data for Screen 2
const COACHES = [
  { id: "career", name: "Career", icon: "briefcase-outline" as const },
  { id: "productivity", name: "Productivity", icon: "timer-outline" as const },
  { id: "mindset", name: "Mindset", icon: "bulb-outline" as const },
  { id: "creative", name: "Creative", icon: "color-palette-outline" as const },
  { id: "fitness", name: "Fitness", icon: "fitness-outline" as const },
];

// Onboarding screen content
const SCREENS = [
  {
    id: "1",
    type: "value-proposition",
    badge: "ALFRED CONCIERGE",
    headline: "Your AI Butler for\nLife's Challenges",
    subtext: "The right guidance at the right moment—simple, personal, private.",
  },
  {
    id: "2",
    type: "coaches",
    headline: "Specialized Coaches\nfor Every Need",
    subtext: "Career. Productivity. Mindset. Creativity. Fitness.\nChoose your coach and start talking.",
  },
  {
    id: "3",
    type: "get-started",
    headline: "Tell Alfred\nAbout Yourself",
    subtext: "Four quick questions so Alfred can give you personalized advice. Takes 90 seconds.",
  },
];

interface WelcomeScreenProps {
  onComplete?: () => void;
}

// Swipe hint component with animated arrow
function SwipeHint({ visible }: { visible: boolean }) {
  const translateX = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      // Fade in
      Animated.timing(opacity, {
        toValue: 1,
        duration: 600,
        delay: 1200,
        useNativeDriver: true,
      }).start();

      // Bouncing animation
      const bounceAnimation = Animated.loop(
        Animated.sequence([
          Animated.timing(translateX, {
            toValue: 8,
            duration: 600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(translateX, {
            toValue: 0,
            duration: 600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      bounceAnimation.start();

      return () => bounceAnimation.stop();
    } else {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  return (
    <Animated.View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        opacity,
        marginTop: 24,
      }}
    >
      <Text
        style={{
          color: COLORS.muted,
          fontSize: 13,
          fontWeight: "500",
          marginRight: 4,
        }}
      >
        Swipe to continue
      </Text>
      <Animated.View style={{ transform: [{ translateX }] }}>
        <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
      </Animated.View>
    </Animated.View>
  );
}

// Individual coach icon component with staggered animation
function CoachIcon({
  name,
  icon,
  delay,
  isVisible,
}: {
  name: string;
  icon: keyof typeof Ionicons.glyphMap;
  delay: number;
  isVisible: boolean;
}) {
  const scale = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isVisible) {
      Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          delay,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 300,
          delay,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isVisible, delay]);

  return (
    <Animated.View
      style={{
        alignItems: "center",
        width: 72,
        opacity,
        transform: [{ scale }],
      }}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          backgroundColor: COLORS.accentDim,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 8,
          borderWidth: 1,
          borderColor: COLORS.border,
        }}
      >
        <Ionicons name={icon} size={24} color={COLORS.accent} />
      </View>
      <Text
        style={{
          color: COLORS.muted,
          fontSize: 11,
          fontWeight: "500",
          textAlign: "center",
        }}
      >
        {name}
      </Text>
    </Animated.View>
  );
}

// Animated page indicator dots
function PageIndicator({
  currentIndex,
  total,
  scrollX,
}: {
  currentIndex: number;
  total: number;
  scrollX: Animated.Value;
}) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "center", gap: 8 }}>
      {Array.from({ length: total }).map((_, index) => {
        const inputRange = [
          (index - 1) * SCREEN_WIDTH,
          index * SCREEN_WIDTH,
          (index + 1) * SCREEN_WIDTH,
        ];

        const width = scrollX.interpolate({
          inputRange,
          outputRange: [8, 24, 8],
          extrapolate: "clamp",
        });

        const backgroundColor = scrollX.interpolate({
          inputRange,
          outputRange: [COLORS.border, COLORS.accent, COLORS.border],
          extrapolate: "clamp",
        });

        return (
          <Animated.View
            key={index}
            style={{
              width,
              height: 8,
              borderRadius: 4,
              backgroundColor,
            }}
          />
        );
      })}
    </View>
  );
}

// Screen 1: Value Proposition
function ValuePropositionScreen({
  fadeAnim,
  slideAnim,
  showSwipeHint,
}: {
  fadeAnim: Animated.Value;
  slideAnim: Animated.Value;
  showSwipeHint: boolean;
}) {
  const iconRotate = useRef(new Animated.Value(0)).current;
  const iconScale = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    // Icon entrance animation
    Animated.parallel([
      Animated.spring(iconScale, {
        toValue: 1,
        tension: 50,
        friction: 7,
        delay: 300,
        useNativeDriver: true,
      }),
      Animated.timing(iconRotate, {
        toValue: 1,
        duration: 800,
        delay: 300,
        easing: Easing.out(Easing.back(1.5)),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const rotation = iconRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ["-15deg", "0deg"],
  });

  return (
    <View style={{ flex: 1, paddingHorizontal: 32 }}>
      {/* Header Content */}
      <Animated.View
        style={{
          alignItems: "center",
          paddingTop: 48,
          opacity: fadeAnim,
        }}
      >
        {/* Animated Logo */}
        <Animated.View
          style={{
            marginBottom: 24,
            transform: [{ scale: iconScale }, { rotate: rotation }],
          }}
        >
          <Image
            source={require("@/assets/logo-white.png")}
            style={{
              width: 80,
              height: 80,
              resizeMode: "contain",
            }}
          />
        </Animated.View>

        {/* Badge */}
        <Text
          style={{
            color: COLORS.accent,
            fontSize: 11,
            fontWeight: "700",
            letterSpacing: 3,
            textTransform: "uppercase",
          }}
        >
          Alfred Concierge
        </Text>
      </Animated.View>

      {/* Spacer */}
      <View style={{ flex: 1 }} />

      {/* Main Text */}
      <Animated.View
        style={{
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        }}
      >
        <Text
          style={{
            color: COLORS.text,
            fontSize: 44,
            fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
            fontWeight: "500",
            lineHeight: 52,
            letterSpacing: -1,
            marginBottom: 16,
          }}
        >
          Your AI Butler for{"\n"}
          <Text style={{ color: "rgba(255,255,255,0.6)" }}>Life's Challenges</Text>
        </Text>
        <Text
          style={{
            color: COLORS.muted,
            fontSize: 15,
            lineHeight: 22,
            maxWidth: 300,
          }}
        >
          The right guidance at the right moment—simple, personal, private.
        </Text>

        {/* Swipe Hint */}
        <SwipeHint visible={showSwipeHint} />
      </Animated.View>

      {/* Bottom spacer for consistent layout */}
      <View style={{ height: 120 }} />
    </View>
  );
}

// Screen 2: Coaches
function CoachesScreen({
  fadeAnim,
  slideAnim,
  isCurrentScreen,
}: {
  fadeAnim: Animated.Value;
  slideAnim: Animated.Value;
  isCurrentScreen: boolean;
}) {
  return (
    <View style={{ flex: 1, paddingHorizontal: 32 }}>
      {/* Spacer for top alignment */}
      <View style={{ flex: 0.3 }} />

      {/* Main Text */}
      <Animated.View
        style={{
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        }}
      >
        <Text
          style={{
            color: COLORS.text,
            fontSize: 44,
            fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
            fontWeight: "500",
            lineHeight: 52,
            letterSpacing: -1,
            marginBottom: 16,
          }}
        >
          Specialized Coaches{"\n"}
          <Text style={{ color: "rgba(255,255,255,0.6)" }}>for Every Need</Text>
        </Text>
        <Text
          style={{
            color: COLORS.muted,
            fontSize: 15,
            lineHeight: 22,
            maxWidth: 300,
            marginBottom: 40,
          }}
        >
          Career. Productivity. Mindset. Creativity. Fitness.{"\n"}
          Choose your coach and start talking.
        </Text>
      </Animated.View>

      {/* Coach Icons Grid with staggered animation */}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: 16,
        }}
      >
        {COACHES.map((coach, index) => (
          <CoachIcon
            key={coach.id}
            name={coach.name}
            icon={coach.icon}
            delay={index * 100}
            isVisible={isCurrentScreen}
          />
        ))}
      </View>

      {/* Spacer */}
      <View style={{ flex: 1 }} />

      {/* Bottom spacer for consistent layout */}
      <View style={{ height: 140 }} />
    </View>
  );
}

// Screen 3: Get Started
function GetStartedScreen({
  fadeAnim,
  slideAnim,
  onGetStarted,
  isCurrentScreen,
}: {
  fadeAnim: Animated.Value;
  slideAnim: Animated.Value;
  onGetStarted: () => void;
  isCurrentScreen: boolean;
}) {
  const buttonScale = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isCurrentScreen) {
      // Subtle pulse animation on button
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.02,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [isCurrentScreen]);

  const handlePressIn = () => {
    Animated.spring(buttonScale, {
      toValue: 0.96,
      tension: 100,
      friction: 10,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(buttonScale, {
      toValue: 1,
      tension: 100,
      friction: 10,
      useNativeDriver: true,
    }).start();
  };

  return (
    <View style={{ flex: 1, paddingHorizontal: 32 }}>
      {/* Spacer for top alignment */}
      <View style={{ flex: 0.3 }} />

      {/* Icon */}
      <Animated.View
        style={{
          opacity: fadeAnim,
          marginBottom: 32,
        }}
      >
        <View
          style={{
            width: 64,
            height: 64,
            backgroundColor: COLORS.accentDim,
            borderRadius: 32,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: COLORS.accent,
          }}
        >
          <Ionicons name="chatbubbles-outline" size={28} color={COLORS.accent} />
        </View>
      </Animated.View>

      {/* Main Text */}
      <Animated.View
        style={{
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        }}
      >
        <Text
          style={{
            color: COLORS.text,
            fontSize: 44,
            fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
            fontWeight: "500",
            lineHeight: 52,
            letterSpacing: -1,
            marginBottom: 16,
          }}
        >
          Tell Alfred{"\n"}
          <Text style={{ color: "rgba(255,255,255,0.6)" }}>About Yourself</Text>
        </Text>
        <Text
          style={{
            color: COLORS.muted,
            fontSize: 15,
            lineHeight: 22,
            maxWidth: 300,
          }}
        >
          Four quick questions so Alfred can give you personalized advice. Takes 90 seconds.
        </Text>
      </Animated.View>

      {/* Spacer */}
      <View style={{ flex: 1 }} />

      {/* Get Started Button with animations */}
      <Animated.View
        style={{
          opacity: fadeAnim,
          marginBottom: 24,
          transform: [{ scale: Animated.multiply(buttonScale, pulseAnim) }],
        }}
      >
        <Pressable
          onPress={onGetStarted}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={{
            borderRadius: 16,
            overflow: "hidden",
          }}
        >
          <LinearGradient
            colors={["#3b82f6", "#2563eb"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              paddingVertical: 18,
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
            }}
          >
            <Text
              style={{
                color: "#ffffff",
                fontSize: 16,
                fontWeight: "600",
                letterSpacing: 0.5,
              }}
            >
              Get Started
            </Text>
            <Ionicons name="arrow-forward" size={20} color="#ffffff" style={{ marginLeft: 8 }} />
          </LinearGradient>
        </Pressable>
      </Animated.View>
    </View>
  );
}

export default function WelcomeScreen({ onComplete }: WelcomeScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const scrollX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Fade in animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        delay: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleComplete = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (onComplete) {
      onComplete();
    } else {
      router.replace("/auth");
    }
  }, [onComplete, router]);

  const handleSkip = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    handleComplete();
  }, [handleComplete]);

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index !== null) {
        const newIndex = viewableItems[0].index;
        if (newIndex !== currentIndex) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        setCurrentIndex(newIndex);
      }
    },
    [currentIndex]
  );

  const viewabilityConfig = useRef({
    viewAreaCoveragePercentThreshold: 50,
  }).current;

  const renderScreen = useCallback(
    ({ item, index }: { item: (typeof SCREENS)[0]; index: number }) => {
      return (
        <View style={{ width: SCREEN_WIDTH }}>
          {item.type === "value-proposition" && (
            <ValuePropositionScreen
              fadeAnim={fadeAnim}
              slideAnim={slideAnim}
              showSwipeHint={currentIndex === 0}
            />
          )}
          {item.type === "coaches" && (
            <CoachesScreen
              fadeAnim={fadeAnim}
              slideAnim={slideAnim}
              isCurrentScreen={currentIndex === 1}
            />
          )}
          {item.type === "get-started" && (
            <GetStartedScreen
              fadeAnim={fadeAnim}
              slideAnim={slideAnim}
              onGetStarted={handleComplete}
              isCurrentScreen={currentIndex === 2}
            />
          )}
        </View>
      );
    },
    [fadeAnim, slideAnim, handleComplete, currentIndex]
  );

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: COLORS.background,
        paddingTop: insets.top,
        paddingBottom: insets.bottom + 16,
      }}
    >
      {/* Background gradient */}
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
        <LinearGradient colors={[COLORS.background, "#0a0a0a"]} style={{ flex: 1 }} />
      </View>

      {/* Skip button */}
      <Animated.View
        style={{
          position: "absolute",
          top: insets.top + 16,
          right: 24,
          zIndex: 10,
          opacity: fadeAnim,
        }}
      >
        <Pressable
          onPress={handleSkip}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={({ pressed }) => ({
            opacity: pressed ? 0.6 : 1,
            paddingVertical: 8,
            paddingHorizontal: 12,
            backgroundColor: pressed ? "rgba(255,255,255,0.05)" : "transparent",
            borderRadius: 8,
          })}
        >
          <Text
            style={{
              color: COLORS.muted,
              fontSize: 14,
              fontWeight: "500",
            }}
          >
            Skip
          </Text>
        </Pressable>
      </Animated.View>

      {/* Carousel */}
      <Animated.FlatList
        ref={flatListRef}
        data={SCREENS}
        renderItem={renderScreen}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false }
        )}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
      />

      {/* Animated page indicator */}
      <View style={{ paddingBottom: 8 }}>
        <PageIndicator currentIndex={currentIndex} total={SCREENS.length} scrollX={scrollX} />
      </View>
    </View>
  );
}
