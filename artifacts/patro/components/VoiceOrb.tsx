/**
 * VoiceOrb — ChatGPT-style animated orb that reacts to voice volume & session state.
 */
import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import type { SessionState } from "@/hooks/useVoiceSession";

interface VoiceOrbProps {
  state: SessionState;
  volume: number; // 0..1 live mic level
  size?: number;
}

const STATE_COLOR: Record<SessionState, string> = {
  idle: "#1a1a1a",
  greeting: "#1c3a4a",
  listening: "#1c3a4a",
  recording: "#00d4ff",
  processing: "#7c3aed",
  speaking: "#059669",
};

const STATE_GLOW: Record<SessionState, string> = {
  idle: "transparent",
  greeting: "#0a4a6a",
  listening: "#0a4a6a",
  recording: "#00d4ff",
  processing: "#7c3aed",
  speaking: "#059669",
};

export function VoiceOrb({ state, volume, size = 200 }: VoiceOrbProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const ring1Anim = useRef(new Animated.Value(0)).current;
  const ring2Anim = useRef(new Animated.Value(0)).current;
  const innerGlowAnim = useRef(new Animated.Value(0.3)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (loopRef.current) { loopRef.current.stop(); loopRef.current = null; }

    if (state === "idle") {
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: false }),
        Animated.timing(glowAnim, { toValue: 0, duration: 400, useNativeDriver: false }),
        Animated.timing(ring1Anim, { toValue: 0, duration: 300, useNativeDriver: false }),
        Animated.timing(ring2Anim, { toValue: 0, duration: 300, useNativeDriver: false }),
        Animated.timing(innerGlowAnim, { toValue: 0.1, duration: 400, useNativeDriver: false }),
      ]).start();
      return;
    }

    if (state === "listening") {
      loopRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(innerGlowAnim, { toValue: 0.5, duration: 2000, useNativeDriver: false }),
          Animated.timing(innerGlowAnim, { toValue: 0.2, duration: 2000, useNativeDriver: false }),
        ])
      );
      loopRef.current.start();
      Animated.timing(glowAnim, { toValue: 0.3, duration: 600, useNativeDriver: false }).start();
      return;
    }

    if (state === "processing") {
      loopRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(ring1Anim, { toValue: 1, duration: 1200, useNativeDriver: false }),
          Animated.timing(ring1Anim, { toValue: 0, duration: 0, useNativeDriver: false }),
        ])
      );
      loopRef.current.start();
      setTimeout(() => {
        const loop2 = Animated.loop(
          Animated.sequence([
            Animated.timing(ring2Anim, { toValue: 1, duration: 1600, useNativeDriver: false }),
            Animated.timing(ring2Anim, { toValue: 0, duration: 0, useNativeDriver: false }),
          ])
        );
        loop2.start();
      }, 400);
      Animated.loop(
        Animated.sequence([
          Animated.timing(innerGlowAnim, { toValue: 1, duration: 700, useNativeDriver: false }),
          Animated.timing(innerGlowAnim, { toValue: 0.5, duration: 700, useNativeDriver: false }),
        ])
      ).start();
      Animated.timing(glowAnim, { toValue: 0.7, duration: 400, useNativeDriver: false }).start();
      return;
    }

    if (state === "speaking") {
      loopRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(ring1Anim, { toValue: 1, duration: 900, useNativeDriver: false }),
          Animated.timing(ring1Anim, { toValue: 0, duration: 0, useNativeDriver: false }),
        ])
      );
      loopRef.current.start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(innerGlowAnim, { toValue: 1, duration: 500, useNativeDriver: false }),
          Animated.timing(innerGlowAnim, { toValue: 0.6, duration: 500, useNativeDriver: false }),
        ])
      ).start();
      Animated.timing(glowAnim, { toValue: 0.6, duration: 400, useNativeDriver: false }).start();
      return;
    }
  }, [state]);

  // Real-time volume → orb scale while recording
  useEffect(() => {
    if (state !== "recording") return;
    const targetScale = 1 + volume * 0.25;
    Animated.spring(scaleAnim, {
      toValue: targetScale,
      useNativeDriver: false,
      speed: 40,
      bounciness: 0,
    }).start();
    // Also update glow with volume
    Animated.timing(glowAnim, {
      toValue: 0.4 + volume * 0.6,
      duration: 80,
      useNativeDriver: false,
    }).start();
    // rings pulse with volume
    if (volume > 0.4) {
      Animated.sequence([
        Animated.timing(ring1Anim, { toValue: volume, duration: 300, useNativeDriver: false }),
        Animated.timing(ring1Anim, { toValue: 0, duration: 400, useNativeDriver: false }),
      ]).start();
    }
  }, [volume, state]);

  const color = STATE_COLOR[state];
  const glowColor = STATE_GLOW[state];

  const ring1Size = ring1Anim.interpolate({ inputRange: [0, 1], outputRange: [size, size * 1.6] });
  const ring1Opacity = ring1Anim.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.35, 0] });
  const ring2Size = ring2Anim.interpolate({ inputRange: [0, 1], outputRange: [size, size * 2] });
  const ring2Opacity = ring2Anim.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.2, 0] });

  return (
    <View style={[styles.container, { width: size * 2.2, height: size * 2.2 }]}>
      {/* Outer ripple rings */}
      <Animated.View
        style={[styles.ring, {
          width: ring2Size, height: ring2Size,
          borderRadius: size,
          borderColor: glowColor,
          opacity: ring2Opacity,
        }]}
      />
      <Animated.View
        style={[styles.ring, {
          width: ring1Size, height: ring1Size,
          borderRadius: size,
          borderColor: glowColor,
          opacity: ring1Opacity,
        }]}
      />

      {/* Glow halo */}
      <Animated.View
        style={[styles.glow, {
          width: size * 1.3,
          height: size * 1.3,
          borderRadius: size * 0.65,
          backgroundColor: glowColor,
          opacity: glowAnim,
        }]}
      />

      {/* Core orb */}
      <Animated.View
        style={[styles.core, {
          width: size, height: size, borderRadius: size / 2,
          backgroundColor: color,
          transform: [{ scale: scaleAnim }],
          shadowColor: glowColor,
        }]}
      >
        {/* Inner highlight */}
        <Animated.View
          style={[styles.innerHighlight, {
            width: size * 0.45,
            height: size * 0.45,
            borderRadius: size * 0.225,
            backgroundColor: glowColor,
            opacity: innerGlowAnim,
          }]}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", borderWidth: 1 },
  glow: {
    position: "absolute",
  },
  core: {
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 40,
    shadowOpacity: 1,
    elevation: 20,
  },
  innerHighlight: {
    position: "absolute",
    top: "18%",
    left: "20%",
  },
});
