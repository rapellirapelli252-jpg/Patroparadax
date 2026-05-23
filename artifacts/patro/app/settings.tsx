import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import {
  Platform,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { usePatro } from "@/context/PatroContext";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { wakeWordEnabled, setWakeWordEnabled, language, setLanguage } = usePatro();

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const langs: { key: "en" | "te" | "auto"; label: string; sub: string }[] = [
    { key: "auto", label: "Auto Detect", sub: "English + Telugu" },
    { key: "en", label: "English", sub: "English only" },
    { key: "te", label: "Telugu", sub: "తెలుగు మాత్రమే" },
  ];

  return (
    <View style={[styles.container, { backgroundColor: "#050a0f" }]}>
      <View style={[styles.header, { paddingTop: topInset + 8 }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#5a7080" />
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={[styles.content, { paddingBottom: bottomInset + 24 }]}>
        <Text style={styles.section}>ASSISTANT</Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconCircle, { backgroundColor: "#0a2830" }]}>
                <Ionicons name="radio-outline" size={18} color="#00e5a0" />
              </View>
              <View>
                <Text style={styles.rowTitle}>Wake Word</Text>
                <Text style={styles.rowSub}>Say "Hey Patro" anytime</Text>
              </View>
            </View>
            <Switch
              value={wakeWordEnabled}
              onValueChange={setWakeWordEnabled}
              trackColor={{ false: "#1a2a3a", true: "#00e5a0" }}
              thumbColor="#ffffff"
            />
          </View>
        </View>

        <Text style={[styles.section, { marginTop: 24 }]}>LANGUAGE</Text>

        <View style={styles.card}>
          {langs.map((l, i) => (
            <React.Fragment key={l.key}>
              {i > 0 && <View style={styles.divider} />}
              <TouchableOpacity
                style={styles.row}
                onPress={() => setLanguage(l.key)}
                activeOpacity={0.7}
              >
                <View style={styles.rowLeft}>
                  <View
                    style={[
                      styles.iconCircle,
                      {
                        backgroundColor:
                          language === l.key ? "#0a1e30" : "#080f18",
                      },
                    ]}
                  >
                    <Ionicons
                      name="language-outline"
                      size={18}
                      color={language === l.key ? "#00d4ff" : "#3a5565"}
                    />
                  </View>
                  <View>
                    <Text
                      style={[
                        styles.rowTitle,
                        { color: language === l.key ? "#00d4ff" : "#c0d8e8" },
                      ]}
                    >
                      {l.label}
                    </Text>
                    <Text style={styles.rowSub}>{l.sub}</Text>
                  </View>
                </View>
                {language === l.key && (
                  <Ionicons name="checkmark" size={20} color="#00d4ff" />
                )}
              </TouchableOpacity>
            </React.Fragment>
          ))}
        </View>

        <Text style={[styles.section, { marginTop: 24 }]}>ABOUT</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconCircle, { backgroundColor: "#0a0a1a" }]}>
                <Ionicons name="information-circle-outline" size={18} color="#5a7080" />
              </View>
              <View>
                <Text style={styles.rowTitle}>Patro AI</Text>
                <Text style={styles.rowSub}>Version 1.0 • Powered by GPT-5</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.wakeWordHint}>
          <Ionicons name="bulb-outline" size={14} color="#3a5565" />
          <Text style={styles.hintText}>
            Tip: Enable wake word to activate Patro hands-free by saying "Hey Patro"
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: "#c0d8e8",
    letterSpacing: 0.5,
  },
  content: { paddingHorizontal: 16 },
  section: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: "#3a5565",
    letterSpacing: 1.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: "#0d1821",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#1a2a3a",
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: "#c0d8e8",
  },
  rowSub: {
    fontSize: 12,
    color: "#3a5565",
    fontFamily: "Inter_400Regular",
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: "#1a2a3a",
    marginLeft: 64,
  },
  wakeWordHint: {
    flexDirection: "row",
    gap: 8,
    marginTop: 20,
    marginHorizontal: 4,
    alignItems: "flex-start",
  },
  hintText: {
    flex: 1,
    fontSize: 12,
    color: "#3a5565",
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
});
