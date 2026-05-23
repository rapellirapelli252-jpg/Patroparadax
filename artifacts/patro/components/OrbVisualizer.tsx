import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

interface OrbVisualizerProps {
  isListening: boolean;
  isThinking: boolean;
  isSpeaking: boolean;
  size?: number;
}

export function OrbVisualizer({
  isListening,
  isThinking,
  isSpeaking,
  size = 180,
}: OrbVisualizerProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0.4)).current;
  const outerAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  const active = isListening || isThinking || isSpeaking;

  useEffect(() => {
    pulseAnim.stopAnimation();
    glowAnim.stopAnimation();
    outerAnim.stopAnimation();
    rotateAnim.stopAnimation();

    if (isListening) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 400, useNativeDriver: false }),
          Animated.timing(pulseAnim, { toValue: 0.92, duration: 400, useNativeDriver: false }),
        ])
      ).start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 400, useNativeDriver: false }),
          Animated.timing(glowAnim, { toValue: 0.6, duration: 400, useNativeDriver: false }),
        ])
      ).start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(outerAnim, { toValue: 1, duration: 600, useNativeDriver: false }),
          Animated.timing(outerAnim, { toValue: 0, duration: 600, useNativeDriver: false }),
        ])
      ).start();
    } else if (isThinking) {
      Animated.loop(
        Animated.timing(rotateAnim, { toValue: 1, duration: 1800, useNativeDriver: false })
      ).start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 0.9, duration: 900, useNativeDriver: false }),
          Animated.timing(glowAnim, { toValue: 0.3, duration: 900, useNativeDriver: false }),
        ])
      ).start();
    } else if (isSpeaking) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 300, useNativeDriver: false }),
          Animated.timing(pulseAnim, { toValue: 0.95, duration: 300, useNativeDriver: false }),
        ])
      ).start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 300, useNativeDriver: false }),
          Animated.timing(glowAnim, { toValue: 0.5, duration: 300, useNativeDriver: false }),
        ])
      ).start();
    } else {
      Animated.spring(pulseAnim, { toValue: 1, useNativeDriver: false }).start();
      Animated.timing(glowAnim, { toValue: 0.4, duration: 600, useNativeDriver: false }).start();
      Animated.timing(outerAnim, { toValue: 0, duration: 400, useNativeDriver: false }).start();
    }
  }, [isListening, isThinking, isSpeaking]);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const orbColor = isListening ? "#00d4ff" : isThinking ? "#7b5cfb" : isSpeaking ? "#00e5a0" : "#00d4ff";
  const ring1Color = isListening ? "rgba(0,212,255,0.3)" : isThinking ? "rgba(123,92,251,0.25)" : isSpeaking ? "rgba(0,229,160,0.3)" : "rgba(0,212,255,0.12)";
  const ring2Color = isListening ? "rgba(0,212,255,0.12)" : isThinking ? "rgba(123,92,251,0.1)" : isSpeaking ? "rgba(0,229,160,0.12)" : "rgba(0,212,255,0.05)";

  return (
    <View style={[styles.container, { width: size * 2, height: size * 2 }]}>
      <View
        style={[
          styles.ring,
          {
            width: size * 1.9,
            height: size * 1.9,
            borderRadius: size * 0.95,
            borderColor: ring2Color,
            opacity: active ? 1 : 0.3,
          },
        ]}
      />
      <View
        style={[
          styles.ring,
          {
            width: size * 1.5,
            height: size * 1.5,
            borderRadius: size * 0.75,
            borderColor: ring1Color,
            opacity: active ? 1 : 0.4,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.outerPulse,
          {
            width: size * 1.3,
            height: size * 1.3,
            borderRadius: size * 0.65,
            backgroundColor: ring1Color,
            opacity: outerAnim,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.orbContainer,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            transform: [{ scale: pulseAnim }, { rotate: spin }],
          },
        ]}
      >
        <Animated.View
          style={[
            styles.orb,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              shadowColor: orbColor,
              shadowRadius: 40,
              shadowOpacity: glowAnim as unknown as number,
              backgroundColor: "#050a0f",
              borderColor: orbColor,
              borderWidth: 2,
            },
          ]}
        >
          <View
            style={[
              styles.innerGlow,
              {
                width: size * 0.6,
                height: size * 0.6,
                borderRadius: size * 0.3,
                backgroundColor: orbColor,
                opacity: 0.15,
              },
            ]}
          />
          <View
            style={[
              styles.coreGlow,
              {
                width: size * 0.3,
                height: size * 0.3,
                borderRadius: size * 0.15,
                backgroundColor: orbColor,
                opacity: 0.6,
              },
            ]}
          />
          <View
            style={[
              styles.coreDot,
              {
                width: size * 0.12,
                height: size * 0.12,
                borderRadius: size * 0.06,
                backgroundColor: "#ffffff",
                opacity: 0.9,
              },
            ]}
          />
        </Animated.View>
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
    borderWidth: 1,
  },
  outerPulse: {
    position: "absolute",
  },
  orbContainer: {
    alignItems: "center",
    justifyContent: "center",
    elevation: 10,
  },
  orb: {
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 0 },
    elevation: 20,
  },
  innerGlow: {
    position: "absolute",
  },
  coreGlow: {
    position: "absolute",
  },
  coreDot: {
    position: "absolute",
  },
});
