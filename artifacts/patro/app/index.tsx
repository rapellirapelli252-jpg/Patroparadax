import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { VoiceOrb } from "@/components/VoiceOrb";
import { usePatro } from "@/context/PatroContext";
import { useVoiceSession } from "@/hooks/useVoiceSession";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { useWakeWord } from "@/hooks/useWakeWord";

type Mode = "home" | "voice" | "text";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { currentConversation, startNewConversation, language } = usePatro();
  const voiceSession = useVoiceSession();
  const textAssistant = useVoiceAssistant();

  const [mode, setMode] = useState<Mode>("home");
  const [textInput, setTextInput] = useState("");

  const wakeWordPulse = useRef(new Animated.Value(1)).current;

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const orbScaleAnim = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: false }),
      Animated.spring(orbScaleAnim, { toValue: 1, useNativeDriver: false }),
    ]).start();
    if (!currentConversation) startNewConversation();
  }, []);

  const enterVoiceMode = async () => {
    setMode("voice");
    await voiceSession.startSession();
  };

  const exitVoiceMode = async () => {
    await voiceSession.stopSession();
    setMode("home");
  };

  const { isWatching } = useWakeWord(enterVoiceMode, mode === "voice");

  useEffect(() => {
    if (!isWatching) {
      wakeWordPulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wakeWordPulse, { toValue: 1.35, duration: 900, useNativeDriver: true }),
        Animated.timing(wakeWordPulse, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isWatching]);

  const handleSendText = async () => {
    const text = textInput.trim();
    if (!text) return;
    setTextInput("");
    Keyboard.dismiss();
    await textAssistant.sendTextMessage(text);
  };

  const messages = currentConversation?.messages ?? [];
  const lastMessages = messages.slice(-8);

  const topPad = Platform.OS === "web" ? 67 : insets.top + 6;
  const botPad = Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) + 20;

  // ─── Voice session screen ──────────────────────────────────────────────────
  if (mode === "voice") {
    const stateLabel: Record<string, string> = {
      greeting: "Hello boss...",
      listening: "Listening...",
      recording: "Hearing you...",
      processing: "Thinking...",
      speaking: "Speaking...",
    };

    return (
      <View style={styles.container}>
        <View style={[styles.voiceScreen, { paddingTop: topPad, paddingBottom: botPad }]}>

          {/* Close button */}
          <View style={styles.voiceTopBar}>
            <TouchableOpacity style={styles.closeBtn} onPress={exitVoiceMode}>
              <Ionicons name="close" size={24} color="#555" />
            </TouchableOpacity>
          </View>

          {/* Orb */}
          <View style={styles.orbWrap}>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={voiceSession.state === "speaking" ? voiceSession.interrupt : undefined}
            >
              <VoiceOrb
                state={voiceSession.state}
                volume={voiceSession.volume}
                size={190}
              />
            </TouchableOpacity>
          </View>

          {/* Status */}
          <View style={styles.statusWrap}>
            <Text style={[styles.statusText, {
              color: voiceSession.state === "recording" ? "#00d4ff"
                : voiceSession.state === "processing" ? "#a78bfa"
                : voiceSession.state === "speaking" ? "#34d399"
                : "#333",
            }]}>
              {stateLabel[voiceSession.state] ?? ""}
            </Text>
          </View>

          {/* Last exchange */}
          <View style={styles.exchangeWrap}>
            {voiceSession.transcript ? (
              <Text style={styles.userSaid} numberOfLines={3}>
                {voiceSession.transcript}
              </Text>
            ) : null}
            {voiceSession.reply ? (
              <Text style={styles.aiSaid} numberOfLines={5}>
                {voiceSession.reply}
              </Text>
            ) : null}
            {!voiceSession.transcript && !voiceSession.reply && (
              <Text style={styles.voiceHint}>
                Start speaking — I'll answer automatically
              </Text>
            )}
          </View>

          {/* Error */}
          {voiceSession.errorMsg ? (
            <TouchableOpacity style={styles.errorBanner} onPress={voiceSession.clearError}>
              <Ionicons name="alert-circle-outline" size={15} color="#f87171" />
              <Text style={styles.errorText}>{voiceSession.errorMsg}</Text>
            </TouchableOpacity>
          ) : null}

          {/* Speaking hint */}
          {voiceSession.state === "speaking" ? (
            <Text style={styles.tapHint}>Tap orb to interrupt</Text>
          ) : null}
        </View>
      </View>
    );
  }

  // ─── Home screen ───────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <Animated.View style={[styles.inner, { opacity: fadeAnim }]}>

        {/* Top bar */}
        <View style={[styles.topBar, { paddingTop: topPad }]}>
          <TouchableOpacity style={styles.iconBtn} onPress={() => router.push("/history")}>
            <Ionicons name="time-outline" size={22} color="#444" />
          </TouchableOpacity>
          <Text style={styles.brand}>PATROPARADAX</Text>
          <View style={{ flexDirection: "row" }}>
            <TouchableOpacity style={styles.iconBtn} onPress={() => router.push("/contacts")}>
              <Ionicons name="people-outline" size={22} color="#444" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={() => router.push("/settings")}>
              <Ionicons name="settings-outline" size={22} color="#444" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Chat history / hints */}
        <View style={styles.chatArea}>
          {lastMessages.length > 0 ? (
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {lastMessages.map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.bubble,
                    msg.role === "user" ? styles.userBubble : styles.aiBubble,
                  ]}
                >
                  <Text style={[
                    styles.bubbleText,
                    { color: msg.role === "user" ? "#d0d0d0" : "#888" },
                  ]}>
                    {msg.content}
                  </Text>
                </View>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.hints}>
              <Text style={styles.hintTitle}>Try saying</Text>
              {[
                `"What's the weather in Hyderabad?"`,
                '"Open WhatsApp"',
                '"Call Mom"',
                '"నాకు తెలుగులో చెప్పు"',
              ].map((h) => (
                <Text key={h} style={styles.hintItem}>{h}</Text>
              ))}
            </View>
          )}
        </View>

        {/* Text input (only when in text mode) */}
        {mode === "text" && (
          <View style={styles.textRow}>
            <TextInput
              style={styles.textInput}
              value={textInput}
              onChangeText={setTextInput}
              placeholder="Ask anything..."
              placeholderTextColor="#333"
              autoFocus
              returnKeyType="send"
              onSubmitEditing={handleSendText}
            />
            <TouchableOpacity style={styles.sendBtn} onPress={handleSendText}>
              <Ionicons
                name="arrow-up-circle"
                size={34}
                color={textInput.trim() ? "#ffffff" : "#2a2a2a"}
              />
            </TouchableOpacity>
          </View>
        )}

        {/* Error from text assistant */}
        {textAssistant.error ? (
          <TouchableOpacity style={styles.errorBanner} onPress={textAssistant.clearError}>
            <Ionicons name="alert-circle-outline" size={15} color="#f87171" />
            <Text style={styles.errorText}>{textAssistant.error}</Text>
          </TouchableOpacity>
        ) : null}

        {/* Wake word indicator */}
        {isWatching && (
          <View style={styles.wakeRow}>
            <Animated.View style={[styles.wakeDot, { transform: [{ scale: wakeWordPulse }] }]} />
            <Text style={styles.wakeText}>Listening for "Hey Patro"</Text>
          </View>
        )}

        {/* Bottom controls */}
        <View style={[styles.bottomBar, { paddingBottom: botPad }]}>

          {/* Text toggle */}
          <TouchableOpacity
            style={styles.sideBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setMode(mode === "text" ? "home" : "text");
            }}
          >
            <Ionicons
              name={mode === "text" ? "close" : "chatbubble-outline"}
              size={22}
              color={mode === "text" ? "#ffffff" : "#444"}
            />
          </TouchableOpacity>

          {/* Main voice button — tap to open voice session */}
          <TouchableOpacity
            style={styles.mainBtn}
            onPress={enterVoiceMode}
            activeOpacity={0.85}
          >
            <Ionicons name="mic" size={30} color="#ffffff" />
          </TouchableOpacity>

          {/* New conversation */}
          <TouchableOpacity
            style={styles.sideBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              startNewConversation();
            }}
          >
            <Ionicons name="add-outline" size={24} color="#444" />
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0a0a0a" },
  inner: { flex: 1 },

  // Top bar
  topBar: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between", paddingHorizontal: 10, paddingBottom: 8,
  },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  brand: { fontSize: 12, color: "#2a2a2a", letterSpacing: 4, fontFamily: "Inter_600SemiBold" },

  // Chat
  chatArea: { flex: 1, marginHorizontal: 16 },
  scrollContent: { paddingVertical: 12, gap: 12 },
  bubble: { maxWidth: "84%", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10 },
  userBubble: { alignSelf: "flex-end", backgroundColor: "#1a1a1a" },
  aiBubble: { alignSelf: "flex-start", backgroundColor: "transparent" },
  bubbleText: { fontSize: 16, fontFamily: "Inter_400Regular", lineHeight: 24 },

  hints: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  hintTitle: { fontSize: 12, color: "#2a2a2a", letterSpacing: 2, textTransform: "uppercase", fontFamily: "Inter_500Medium" },
  hintItem: { fontSize: 14, color: "#222", fontFamily: "Inter_400Regular" },

  // Text input
  textRow: {
    flexDirection: "row", alignItems: "center",
    marginHorizontal: 16, marginBottom: 10,
    backgroundColor: "#141414", borderRadius: 26,
    paddingHorizontal: 18, paddingVertical: 2,
    borderWidth: 1, borderColor: "#222",
  },
  textInput: { flex: 1, color: "#fff", fontSize: 16, fontFamily: "Inter_400Regular", paddingVertical: 12 },
  sendBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },

  // Error
  errorBanner: {
    flexDirection: "row", alignItems: "center", gap: 8,
    marginHorizontal: 16, marginBottom: 10,
    backgroundColor: "rgba(248,113,113,0.08)", borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: "rgba(248,113,113,0.15)",
  },
  errorText: { color: "#f87171", fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },

  // Bottom bar
  bottomBar: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 32, paddingTop: 16,
    backgroundColor: "#0a0a0a",
  },
  sideBtn: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: "#111", alignItems: "center", justifyContent: "center",
  },
  mainBtn: {
    width: 76, height: 76, borderRadius: 38,
    backgroundColor: "#1a1a1a",
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "#2a2a2a",
    shadowColor: "#00d4ff", shadowOffset: { width: 0, height: 0 },
    shadowRadius: 18, shadowOpacity: 0.2, elevation: 8,
  },

  // Wake word indicator
  wakeRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 6,
  },
  wakeDot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: "#00e5a0",
  },
  wakeText: {
    fontSize: 12, color: "#00e5a0",
    fontFamily: "Inter_400Regular", opacity: 0.7,
  },

  // Voice session screen
  voiceScreen: { flex: 1, alignItems: "center" },
  voiceTopBar: { width: "100%", alignItems: "flex-end", paddingHorizontal: 16, marginBottom: 8 },
  closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#111", alignItems: "center", justifyContent: "center" },
  orbWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  statusWrap: { height: 28, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  statusText: { fontSize: 15, fontFamily: "Inter_500Medium", letterSpacing: 0.3 },
  exchangeWrap: { width: "100%", paddingHorizontal: 28, marginBottom: 16, gap: 10, minHeight: 80, alignItems: "center" },
  userSaid: { fontSize: 16, color: "#444", fontFamily: "Inter_400Regular", textAlign: "center" },
  aiSaid: { fontSize: 17, color: "#c0c0c0", fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 26 },
  voiceHint: { fontSize: 14, color: "#222", fontFamily: "Inter_400Regular", textAlign: "center" },
  tapHint: { fontSize: 13, color: "#2a2a2a", fontFamily: "Inter_400Regular", marginBottom: 8 },
});
