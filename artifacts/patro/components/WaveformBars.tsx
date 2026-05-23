import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

interface WaveformBarsProps {
  active: boolean;
  color?: string;
  barCount?: number;
}

export function WaveformBars({
  active,
  color = "#00d4ff",
  barCount = 7,
}: WaveformBarsProps) {
  const animations = useRef(
    Array.from({ length: barCount }, () => new Animated.Value(0.2))
  ).current;

  useEffect(() => {
    if (active) {
      const loopAnims = animations.map((anim, i) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(i * 80),
            Animated.timing(anim, {
              toValue: 0.3 + (i % 3) * 0.25,
              duration: 250 + i * 40,
              useNativeDriver: false,
            }),
            Animated.timing(anim, {
              toValue: 0.2,
              duration: 250 + i * 40,
              useNativeDriver: false,
            }),
          ])
        )
      );
      loopAnims.forEach((a) => a.start());
      return () => loopAnims.forEach((a) => a.stop());
    } else {
      animations.forEach((a) =>
        Animated.timing(a, { toValue: 0.2, duration: 300, useNativeDriver: false }).start()
      );
    }
  }, [active]);

  return (
    <View style={styles.container}>
      {animations.map((anim, i) => (
        <Animated.View
          key={i}
          style={[
            styles.bar,
            {
              backgroundColor: color,
              transform: [{ scaleY: anim }],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 40,
  },
  bar: {
    width: 4,
    height: 40,
    borderRadius: 2,
  },
});
