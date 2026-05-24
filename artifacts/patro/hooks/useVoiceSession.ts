/**
 * useVoiceSession v4 — Robust VAD with polling metering + fallback timer.
 *
 * Key fixes over v3:
 * - Audio mode (allowsRecording) re-applied before EVERY recording cycle.
 *   expo-speech resets the iOS audio session after playback, causing the mic
 *   to silently fail on the next cycle.
 * - prepareToRecordAsync() now receives RECORD_OPTIONS so isMeteringEnabled
 *   actually reaches the native layer (v3 bug: was called with no args).
 * - SPEECH_DB lowered to -70 dB — captures quiet speech reliably.
 * - Fallback timer: if metering never arrives within FALLBACK_MS, automatically
 *   record for FALLBACK_REC_MS then process — guarantees the app always responds.
 */

import * as FileSystem from "expo-file-system/legacy";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  setIsAudioActiveAsync,
  useAudioRecorder,
} from "expo-audio";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { usePatro } from "@/context/PatroContext";
import { handleContactCommand, isContactCommand } from "@/utils/contactsHelper";

export type SessionState =
  | "idle"
  | "greeting"
  | "listening"
  | "recording"
  | "processing"
  | "speaking";

const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN;
const BASE_URL = DOMAIN ? `https://${DOMAIN}` : "";

/** VAD thresholds */
const SPEECH_DB       = -70;    // very permissive — any voice activity
const SILENCE_MS      = 1800;   // silence after speech before stopping
const MIN_SPEECH_MS   = 300;    // minimum utterance worth processing
const MAX_IDLE_MS     = 30_000; // restart loop after this much silence
const FALLBACK_MS     = 2_500;  // if no metering within this → use fallback mode
const FALLBACK_REC_MS = 5_000;  // fallback: record for this long then auto-process

const RECORD_OPTIONS = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  isMeteringEnabled: true,  // needed for VAD via getStatus().metering
};

function normDb(db: number) {
  return Math.max(0, Math.min(1, (Math.max(-80, db) + 80) / 80));
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h >= 5  && h < 12) return "Good morning boss! I'm Patro, ready to help you.";
  if (h >= 12 && h < 17) return "Good afternoon boss! Patro at your service.";
  if (h >= 17 && h < 21) return "Good evening boss! Patro here, what do you need?";
  return "Hey boss! It's late but I'm here. How can I help?";
}

/** Re-apply recording audio mode before every mic cycle. */
async function applyRecordingMode() {
  try {
    await setIsAudioActiveAsync(true);
    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
      interruptionMode: "mixWithOthers",
    });
  } catch {}
}

export function useVoiceSession() {
  const patro = usePatro();

  const [state,      setState]      = useState<SessionState>("idle");
  const [volume,     setVolume]     = useState(0);
  const [transcript, setTranscript] = useState("");
  const [reply,      setReply]      = useState("");
  const [errorMsg,   setErrorMsg]   = useState("");

  const activeRef       = useRef(false);
  const busyRef         = useRef(false);
  const stateRef        = useRef<SessionState>("idle");
  const speechOnRef     = useRef(false);
  const speechStartRef  = useRef(0);
  const gotMeteringRef  = useRef(false); // did we ever get a non-null metering?

  const meteringRef  = useRef<ReturnType<typeof setInterval>  | null>(null);
  const silenceRef   = useRef<ReturnType<typeof setTimeout>   | null>(null);
  const maxIdleRef   = useRef<ReturnType<typeof setTimeout>   | null>(null);
  const fallbackRef  = useRef<ReturnType<typeof setTimeout>   | null>(null);

  const loopRef        = useRef<() => Promise<void>>(async () => {});
  const stopAndProcRef = useRef<() => Promise<void>>(async () => {});
  const procAudioRef   = useRef<(uri: string) => Promise<void>>(async () => {});
  const speakRef       = useRef<(text: string, loopAfter?: boolean) => Promise<void>>(async () => {});

  const audioRecorder = useAudioRecorder(RECORD_OPTIONS);

  // ─── Helpers ──────────────────────────────────────────────────────────────

  const setS = useCallback((s: SessionState) => {
    stateRef.current = s;
    setState(s);
    patro.setIsListening(s === "listening" || s === "recording");
    patro.setIsThinking(s === "processing");
    patro.setIsSpeaking(s === "speaking" || s === "greeting");
  }, [patro]);

  const clearTimers = useCallback(() => {
    if (meteringRef.current) { clearInterval(meteringRef.current);  meteringRef.current = null; }
    if (silenceRef.current)  { clearTimeout(silenceRef.current);    silenceRef.current  = null; }
    if (maxIdleRef.current)  { clearTimeout(maxIdleRef.current);    maxIdleRef.current  = null; }
    if (fallbackRef.current) { clearTimeout(fallbackRef.current);   fallbackRef.current = null; }
  }, []);

  const safeStopRecorder = useCallback(async () => {
    try { if (audioRecorder.isRecording) await audioRecorder.stop(); } catch {}
  }, [audioRecorder]);

  // ─── TTS ──────────────────────────────────────────────────────────────────

  const playAudio = async (text: string, loopAfter = true) => {
    if (!activeRef.current) { busyRef.current = false; return; }
    setS(loopAfter ? "speaking" : "greeting");
    try {
      await Speech.stop();
      const langCode = patro.language === "te" ? "te-IN" : "en-US";
      await new Promise<void>((resolve) => {
        Speech.speak(text, {
          language: langCode,
          rate: Platform.OS === "android" ? 0.85 : 0.9,
          pitch: 1.0,
          onDone: resolve,
          onError: () => resolve(),
          onStopped: resolve,
        });
      });
    } catch {}
    finally {
      busyRef.current = false;
      if (loopAfter && activeRef.current) loopRef.current();
    }
  };
  speakRef.current = playAudio;

  // ─── processAudio — transcribe → AI → speak ───────────────────────────────

  const processAudio = async (uri: string) => {
    if (!activeRef.current) { busyRef.current = false; return; }
    if (!BASE_URL) { setErrorMsg("Server URL not configured"); busyRef.current = false; return; }
    setS("processing");
    try {
      const b64 = await FileSystem.readAsStringAsync(uri, { encoding: "base64" });

      const tr = await fetch(`${BASE_URL}/api/patro/transcribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioBase64: b64 }),
      });
      if (!tr.ok) throw new Error(`Transcribe failed (${tr.status})`);
      const { transcript: text } = await tr.json() as { transcript: string };

      if (!text?.trim()) {
        busyRef.current = false;
        if (activeRef.current) loopRef.current();
        return;
      }
      setTranscript(text);
      patro.addMessage("user", text);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      // Contact shortcut
      if (isContactCommand(text)) {
        const { handled, reply: cr } = await handleContactCommand(text);
        if (handled && cr) {
          setReply(cr);
          patro.addMessage("assistant", cr);
          await speakRef.current(cr, true);
          return;
        }
      }

      // AI chat
      const conv = patro.currentConversation;
      const prior = conv
        ? conv.messages.map((m) => ({ role: m.role, content: m.content }))
        : [];
      const cr = await fetch(`${BASE_URL}/api/patro/text-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, messages: prior, language: patro.language }),
      });
      if (!cr.ok) throw new Error(`Chat failed (${cr.status})`);
      const { reply: aiReply } = await cr.json() as { reply: string };

      if (!aiReply?.trim()) {
        busyRef.current = false;
        if (activeRef.current) loopRef.current();
        return;
      }
      setReply(aiReply);
      patro.addMessage("assistant", aiReply);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await speakRef.current(aiReply, true);

    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      busyRef.current = false;
      if (activeRef.current) loopRef.current();
    }
  };
  procAudioRef.current = processAudio;

  // ─── stopAndProcess ───────────────────────────────────────────────────────

  const stopAndProcess = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    clearTimers();
    speechOnRef.current = false;
    setVolume(0);
    try {
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      if (uri) {
        await procAudioRef.current(uri);
      } else {
        busyRef.current = false;
        if (activeRef.current) loopRef.current();
      }
    } catch (err) {
      setErrorMsg(`Recording error: ${err instanceof Error ? err.message : err}`);
      busyRef.current = false;
      if (activeRef.current) loopRef.current();
    }
  };
  stopAndProcRef.current = stopAndProcess;

  // ─── startListeningLoop ───────────────────────────────────────────────────

  const startListeningLoop = async () => {
    if (!activeRef.current) return;
    clearTimers();
    speechOnRef.current   = false;
    speechStartRef.current = 0;
    busyRef.current       = false;
    gotMeteringRef.current = false;
    setVolume(0);

    // Re-apply audio mode every cycle — expo-speech resets iOS audio session
    await applyRecordingMode();

    try {
      // Pass RECORD_OPTIONS so isMeteringEnabled reaches the native layer
      await audioRecorder.prepareToRecordAsync(RECORD_OPTIONS);
      if (!activeRef.current) return;
      audioRecorder.record();
      setS("listening");

      // Auto-restart after long silence
      maxIdleRef.current = setTimeout(() => {
        if (stateRef.current === "listening" && activeRef.current) {
          loopRef.current();
        }
      }, MAX_IDLE_MS);

      // VAD — poll getStatus().metering every 100 ms
      meteringRef.current = setInterval(() => {
        if (!activeRef.current || busyRef.current) return;
        const s = stateRef.current;
        if (s !== "listening" && s !== "recording") return;

        const status = audioRecorder.getStatus();
        const db: number = status.metering ?? -160;

        if (db > -160) gotMeteringRef.current = true;
        setVolume(normDb(db));

        if (db > SPEECH_DB) {
          // Speech detected
          if (fallbackRef.current) { clearTimeout(fallbackRef.current); fallbackRef.current = null; }
          if (!speechOnRef.current) {
            speechOnRef.current    = true;
            speechStartRef.current = Date.now();
            setS("recording");
            if (maxIdleRef.current) { clearTimeout(maxIdleRef.current); maxIdleRef.current = null; }
          }
          if (silenceRef.current) { clearTimeout(silenceRef.current); silenceRef.current = null; }

        } else if (speechOnRef.current && !silenceRef.current) {
          // Silence after speech — countdown to stop
          silenceRef.current = setTimeout(() => {
            const dur = Date.now() - speechStartRef.current;
            if (dur < MIN_SPEECH_MS) {
              speechOnRef.current = false;
              silenceRef.current  = null;
              return;
            }
            clearTimers();
            stopAndProcRef.current();
          }, SILENCE_MS);
        }
      }, 100);

      // Fallback: if metering never arrives, auto-record for FALLBACK_REC_MS
      // then process — guarantees response even without working VAD
      fallbackRef.current = setTimeout(() => {
        if (!activeRef.current || busyRef.current || gotMeteringRef.current) return;
        setS("recording");
        fallbackRef.current = setTimeout(() => {
          if (!activeRef.current || busyRef.current) return;
          clearTimers();
          stopAndProcRef.current();
        }, FALLBACK_REC_MS);
      }, FALLBACK_MS);

    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(`Mic error: ${msg}`);
      setS("idle");
      activeRef.current = false;
    }
  };
  loopRef.current = startListeningLoop;

  // ─── Public API ────────────────────────────────────────────────────────────

  const startSession = useCallback(async () => {
    setErrorMsg(""); setTranscript(""); setReply("");
    if (!patro.currentConversation) patro.startNewConversation();

    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) { setErrorMsg("Microphone permission required"); return; }

    await applyRecordingMode();
    activeRef.current = true;
    busyRef.current   = false;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    await speakRef.current(getGreeting(), false);
    await loopRef.current();
  }, [patro]);

  const stopSession = useCallback(async () => {
    activeRef.current = false;
    busyRef.current   = false;
    clearTimers();
    try { await Speech.stop(); } catch {}
    await safeStopRecorder();
    setS("idle");
    setVolume(0);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  }, [clearTimers, safeStopRecorder, setS]);

  const interrupt = useCallback(async () => {
    if (stateRef.current !== "speaking") return;
    try { await Speech.stop(); } catch {}
    busyRef.current = false;
    if (activeRef.current) loopRef.current();
  }, []);

  useEffect(() => {
    return () => {
      activeRef.current = false;
      clearTimers();
      Speech.stop().catch(() => {});
      safeStopRecorder();
    };
  }, [clearTimers, safeStopRecorder]);

  return {
    state, volume, transcript, reply, errorMsg,
    clearError: () => setErrorMsg(""),
    startSession, stopSession, interrupt,
  };
}
