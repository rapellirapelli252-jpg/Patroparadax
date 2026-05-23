import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system/legacy";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import { useCallback, useRef, useState } from "react";
import { Platform } from "react-native";
import { usePatro } from "@/context/PatroContext";
import { handleContactCommand, isContactCommand } from "@/utils/contactsHelper";

const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN;
const BASE_URL = DOMAIN ? `https://${DOMAIN}` : "";

function generateId(): string {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

export function useVoiceAssistant() {
  const {
    addMessage,
    setIsListening,
    setIsThinking,
    setIsSpeaking,
    setLastTranscript,
    currentConversation,
    startNewConversation,
    language,
  } = usePatro();

  const recordingRef = useRef<Audio.Recording | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stopSpeaking = useCallback(async () => {
    try { await Speech.stop(); } catch {}
    soundRef.current = null;
    setIsSpeaking(false);
  }, [setIsSpeaking]);

  const speakText = useCallback(
    async (text: string) => {
      try {
        setIsSpeaking(true);
        await Speech.stop();
        const langCode = language === "te" ? "te-IN" : "en-US";
        await new Promise<void>((resolve) => {
          Speech.speak(text, {
            language: langCode,
            rate: 0.9,
            pitch: 1.0,
            onDone: () => { setIsSpeaking(false); resolve(); },
            onError: () => { setIsSpeaking(false); resolve(); },
            onStopped: () => { setIsSpeaking(false); resolve(); },
          });
        });
      } catch {
        setIsSpeaking(false);
      }
    },
    [language, setIsSpeaking, stopSpeaking]
  );

  const askAI = useCallback(
    async (
      userText: string,
      messages: { role: "user" | "assistant"; content: string }[]
    ): Promise<string> => {
      if (!BASE_URL) return "";
      const resp = await fetch(`${BASE_URL}/api/patro/text-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userText, messages, language }),
      });
      if (!resp.ok) return "";
      const data = await resp.json();
      return data.reply ?? "";
    },
    [BASE_URL, language]
  );

  const processTranscript = useCallback(
    async (transcript: string) => {
      if (!transcript.trim()) return;

      setLastTranscript(transcript);
      addMessage("user", transcript);

      const conv = currentConversation;
      const priorMessages = conv
        ? conv.messages.map((m) => ({ role: m.role, content: m.content }))
        : [];

      if (isContactCommand(transcript)) {
        const { handled, reply } = await handleContactCommand(transcript);
        if (handled && reply) {
          addMessage("assistant", reply);
          setIsThinking(false);
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          await speakText(reply);
          return;
        }
      }

      const reply = await askAI(transcript, priorMessages);
      if (reply) {
        addMessage("assistant", reply);
        setIsThinking(false);
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        await speakText(reply);
      } else {
        setIsThinking(false);
      }
    },
    [addMessage, askAI, currentConversation, setIsThinking, setLastTranscript, speakText]
  );

  const processAudio = useCallback(
    async (uri: string) => {
      if (!BASE_URL) {
        setError("Server not available");
        return;
      }
      try {
        setIsThinking(true);
        setIsListening(false);

        const base64 = await FileSystem.readAsStringAsync(uri, {
          encoding: "base64",
        });

        const resp = await fetch(`${BASE_URL}/api/patro/transcribe`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ audioBase64: base64 }),
        });

        if (!resp.ok) {
          setIsThinking(false);
          setError("Could not transcribe audio");
          return;
        }

        const { transcript } = await resp.json();
        await processTranscript(transcript);
      } catch {
        setIsThinking(false);
        setError("Something went wrong");
      }
    },
    [BASE_URL, processTranscript, setIsListening, setIsThinking]
  );

  const startListening = useCallback(async () => {
    try {
      setError(null);
      if (!currentConversation) {
        startNewConversation();
      }

      if (Platform.OS !== "web") {
        const { granted } = await Audio.requestPermissionsAsync();
        if (!granted) {
          setError("Microphone permission required");
          return;
        }
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });
      }

      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      await recording.startAsync();
      recordingRef.current = recording;
      setIsListening(true);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      setError("Could not start recording");
    }
  }, [currentConversation, setIsListening, startNewConversation]);

  const stopListening = useCallback(async () => {
    const recording = recordingRef.current;
    if (!recording) return;
    try {
      await recording.stopAndUnloadAsync();
      if (Platform.OS !== "web") {
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      }
      const uri = recording.getURI();
      recordingRef.current = null;
      if (uri) {
        await processAudio(uri);
      }
    } catch {
      setIsListening(false);
      setError("Recording failed");
    }
  }, [processAudio, setIsListening]);

  const sendTextMessage = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      if (!currentConversation) startNewConversation();

      addMessage("user", text);
      setIsThinking(true);

      const conv = currentConversation;
      const priorMessages = conv
        ? conv.messages.map((m) => ({ role: m.role, content: m.content }))
        : [];

      if (isContactCommand(text)) {
        const { handled, reply } = await handleContactCommand(text);
        if (handled && reply) {
          addMessage("assistant", reply);
          setIsThinking(false);
          await speakText(reply);
          return;
        }
      }

      const reply = await askAI(text, priorMessages);
      if (reply) {
        addMessage("assistant", reply);
        setIsThinking(false);
        await speakText(reply);
      } else {
        setIsThinking(false);
      }
    },
    [
      addMessage,
      askAI,
      currentConversation,
      setIsThinking,
      speakText,
      startNewConversation,
    ]
  );

  return {
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
    sendTextMessage,
    error,
    clearError: () => setError(null),
  };
}
