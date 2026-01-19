import { useThemeColor } from "heroui-native";
import { useEffect, useRef } from "react";
import { Animated, View, type DimensionValue, type ViewStyle } from "react-native";

type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
};

export function Skeleton({ width = "100%", height = 16, borderRadius = 8, style }: SkeletonProps) {
  const opacity = useRef(new Animated.Value(0.3)).current;
  const backgroundColor = useThemeColor("muted");

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.7,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width: width as DimensionValue,
          height,
          borderRadius,
          backgroundColor,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function SkeletonCard() {
  return (
    <View className="bg-secondary rounded-xl p-4 mb-3">
      <View className="flex-row items-center">
        <Skeleton width={48} height={48} borderRadius={24} />
        <View className="flex-1 ml-3">
          <Skeleton width="60%" height={18} style={{ marginBottom: 8 }} />
          <Skeleton width="90%" height={14} />
        </View>
      </View>
    </View>
  );
}

export function SkeletonMessage({ isUser = false }: { isUser?: boolean }) {
  return (
    <View className={`flex-row ${isUser ? "justify-end" : "justify-start"} mb-3 px-4`}>
      <View className={`max-w-[80%] ${isUser ? "items-end" : "items-start"}`}>
        <Skeleton 
          width={isUser ? 150 : 220} 
          height={60} 
          borderRadius={16} 
        />
      </View>
    </View>
  );
}

export function CoachListSkeleton() {
  return (
    <View className="px-4 pt-2">
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
    </View>
  );
}

export function ChatSkeleton() {
  return (
    <View className="flex-1 py-4">
      <SkeletonMessage isUser={false} />
      <SkeletonMessage isUser={true} />
      <SkeletonMessage isUser={false} />
      <SkeletonMessage isUser={true} />
    </View>
  );
}
