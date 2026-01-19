import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { Animated, Image, View } from "react-native";

// Design tokens
const COLORS = {
  background: "#111111",
  text: "#ffffff",
  muted: "#71717a",
  accent: "#3b82f6",
};

const LOADING_MESSAGES = [
  "Warming up your Alfred experience...",
  "Getting everything just right for you...",
  "Preparing your smart assistant...",
  "Here we go! Hang tight...",
];

type LoadingTransitionProps = {
  onComplete?: () => void;
  duration?: number; // Total duration in ms before calling onComplete
};

export function LoadingTransition({ 
  onComplete, 
  duration = 2500 
}: LoadingTransitionProps) {
  const [messageIndex, setMessageIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const textFadeAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Initial fade in
  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);

  // Logo pulse animation
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  // Rotate through messages
  useEffect(() => {
    const messageInterval = duration / LOADING_MESSAGES.length;
    
    const interval = setInterval(() => {
      // Fade out current message
      Animated.timing(textFadeAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start(() => {
        setMessageIndex((prev) => {
          const next = prev + 1;
          if (next >= LOADING_MESSAGES.length) {
            clearInterval(interval);
            return prev;
          }
          return next;
        });
        // Fade in new message
        Animated.timing(textFadeAnim, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }).start();
      });
    }, messageInterval);

    return () => clearInterval(interval);
  }, [duration, textFadeAnim]);

  // Complete after duration
  useEffect(() => {
    const timer = setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      
      // Fade out then call onComplete
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        onComplete?.();
      });
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onComplete, fadeAnim]);

  return (
    <Animated.View
      style={{
        flex: 1,
        backgroundColor: COLORS.background,
        alignItems: "center",
        justifyContent: "center",
        opacity: fadeAnim,
      }}
    >
      {/* Logo */}
      <Animated.View
        style={{
          transform: [{ scale: pulseAnim }],
          marginBottom: 32,
        }}
      >
        <Image
          source={require("@/assets/logo-white.png")}
          style={{
            width: 100,
            height: 100,
            resizeMode: "contain",
          }}
        />
      </Animated.View>

      {/* Loading message */}
      <Animated.Text
        style={{
          color: COLORS.muted,
          fontSize: 16,
          fontWeight: "500",
          letterSpacing: 1,
          opacity: textFadeAnim,
        }}
      >
        {LOADING_MESSAGES[messageIndex]}
      </Animated.Text>

      {/* Subtle loading bar */}
      <View
        style={{
          position: "absolute",
          bottom: 100,
          width: 200,
          height: 2,
          backgroundColor: "rgba(255, 255, 255, 0.1)",
          borderRadius: 1,
          overflow: "hidden",
        }}
      >
        <Animated.View
          style={{
            width: `${((messageIndex + 1) / LOADING_MESSAGES.length) * 100}%`,
            height: "100%",
            backgroundColor: COLORS.accent,
          }}
        />
      </View>
    </Animated.View>
  );
}
