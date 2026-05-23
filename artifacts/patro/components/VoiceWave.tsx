import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

interface VoiceWaveProps {
  isListening: boolean;
  isThinking: boolean;
  isSpeaking: boolean;
  size?: number;
}

export function VoiceWave({
  isListening,
  isThinking,
  isSpeaking,
  size = 200,
}: VoiceWaveProps) {
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const ring3 = useRef(new Animated.Value(0)).current;
  const coreScale = useRef(new Animated.Value(1)).current;
  const coreOpacity = useRef(new Animated.Value(0.9)).current;

  const active = isListening || isThinking || isSpeaking;

  useEffect(() => {
    ring1.stopAnimation();
    ring2.stopAnimation();
    ring3.stopAnimation();
    coreScale.stopAnimation();
    coreOpacity.stopAnimation();

    if (!active) {
      Animated.parallel([
        Animated.timing(ring1, { toValue: 0, duration: 400, useNativeDriver: false }),
        Animated.timing(ring2, { toValue: 0, duration: 400, useNativeDriver: false }),
        Animated.timing(ring3, { toValue: 0, duration: 400, useNativeDriver: false }),
        Animated.spring(coreScale, { toValue: 1, useNativeDriver: false }),
        Animated.timing(coreOpacity, { toValue: 0.9, duration: 400, useNativeDriver: false }),
      ]).start();
      return;
    }

    const duration1 = isListening ? 1000 : isThinking ? 1600 : 800;
    const duration2 = isListening ? 1400 : isThinking ? 2200 : 1100;
    const duration3 = isListening ? 1800 : isThinking ? 2800 : 1400;

    Animated.loop(
      Animated.sequence([
        Animated.timing(ring1, { toValue: 1, duration: duration1, useNativeDriver: false }),
        Animated.timing(ring1, { toValue: 0, duration: 0, useNativeDriver: false }),
      ])
    ).start();
    setTimeout(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(ring2, { toValue: 1, duration: duration2, useNativeDriver: false }),
          Animated.timing(ring2, { toValue: 0, duration: 0, useNativeDriver: false }),
        ])
      ).start();
    }, 300);
    setTimeout(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(ring3, { toValue: 1, duration: duration3, useNativeDriver: false }),
          Animated.timing(ring3, { toValue: 0, duration: 0, useNativeDriver: false }),
        ])
      ).start();
    }, 600);

    Animated.loop(
      Animated.sequence([
        Animated.timing(coreScale, {
          toValue: isListening ? 1.08 : isThinking ? 1.04 : 1.06,
          duration: 600,
          useNativeDriver: false,
        }),
        Animated.timing(coreScale, { toValue: 1, duration: 600, useNativeDriver: false }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(coreOpacity, { toValue: 1, duration: 600, useNativeDriver: false }),
        Animated.timing(coreOpacity, { toValue: 0.75, duration: 600, useNativeDriver: false }),
      ])
    ).start();

    return () => {
      ring1.stopAnimation();
      ring2.stopAnimation();
      ring3.stopAnimation();
      coreScale.stopAnimation();
      coreOpacity.stopAnimation();
    };
  }, [isListening, isThinking, isSpeaking]);

  const color = isListening
    ? "#00d4ff"
    : isThinking
    ? "#a78bfa"
    : isSpeaking
    ? "#34d399"
    : "#4a9aba";

  const ringSize1 = ring1.interpolate({ inputRange: [0, 1], outputRange: [size * 0.62, size] });
  const ringOp1 = ring1.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.6, 0.4, 0] });
  const ringSize2 = ring2.interpolate({ inputRange: [0, 1], outputRange: [size * 0.62, size * 1.2] });
  const ringOp2 = ring2.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 0.25, 0] });
  const ringSize3 = ring3.interpolate({ inputRange: [0, 1], outputRange: [size * 0.62, size * 1.4] });
  const ringOp3 = ring3.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.25, 0.12, 0] });

  const coreSize = size * 0.62;

  return (
    <View style={[styles.container, { width: size * 1.5, height: size * 1.5 }]}>
      <Animated.View
        style={[
          styles.ring,
          {
            width: ringSize3,
            height: ringSize3,
            borderRadius: size * 0.7,
            borderColor: color,
            opacity: ringOp3,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.ring,
          {
            width: ringSize2,
            height: ringSize2,
            borderRadius: size * 0.6,
            borderColor: color,
            opacity: ringOp2,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.ring,
          {
            width: ringSize1,
            height: ringSize1,
            borderRadius: size * 0.5,
            borderColor: color,
            opacity: ringOp1,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.core,
          {
            width: coreSize,
            height: coreSize,
            borderRadius: coreSize / 2,
            backgroundColor: color,
            transform: [{ scale: coreScale }],
            opacity: coreOpacity,
            shadowColor: color,
          },
        ]}
      >
        <View
          style={[
            styles.coreInner,
            {
              width: coreSize * 0.55,
              height: coreSize * 0.55,
              borderRadius: coreSize * 0.275,
              backgroundColor: "#0d0d0d",
              opacity: 0.7,
            },
          ]}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    borderWidth: 1.5,
  },
  core: {
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 30,
    shadowOpacity: 0.5,
    elevation: 20,
  },
  coreInner: {
    position: "absolute",
  },
});
