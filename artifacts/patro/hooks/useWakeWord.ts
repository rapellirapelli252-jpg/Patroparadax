/**
 * useWakeWord — continuous background listener for "Hey Patro" / "Patro".
 *
 * Records fixed-length clips, transcribes them cheaply, and fires
 * onWakeWordDetected() when a wake phrase is found.
 *
 * Only active when wakeWordEnabled = true and no session is running.
 */

import * as FileSystem from "expo-file-system/legacy";
import * as Haptics from "expo-haptics";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  setIsAudioActiveAsync,
  useAudioRecorder,
} from "expo-audio";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePatro } from "@/context/PatroContext";

const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN;
const BASE_URL = DOMAIN ? `https://${DOMAIN}` : "";

const CLIP_MS = 3000;

const WAKE_PHRASES = [
  "patro", "hey patro", "hi patro", "ok patro",
  "pataro", "patron", "pedro", "petro",
];

// Must use HIGH_QUALITY — LOW_QUALITY produces .3gp on Android which Whisper rejects
const RECORD_OPTIONS = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  isMeteringEnabled: false,
};

function hasWakePhrase(text: string): boolean {
  const lower = text.toLowerCase();
  return WAKE_PHRASES.some((p) => lower.includes(p));
}

export function useWakeWord(
  onWakeWordDetected: () => void,
  sessionActive: boolean,
) {
  const { wakeWordEnabled } = usePatro();
  const [isWatching, setIsWatching] = useState(false);

  const activeRef = useRef(false);
  const timerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioRecorder = useAudioRecorder(RECORD_OPTIONS);

  const clearTimer = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  };

  const safeStop = async () => {
    try { if (audioRecorder.isRecording) await audioRecorder.stop(); } catch {}
  };

  const stopWatching = useCallback(async () => {
    activeRef.current = false;
    setIsWatching(false);
    clearTimer();
    await safeStop();
  }, [audioRecorder]);

  const runLoop = useCallback(async () => {
    if (!activeRef.current || !BASE_URL) return;

    try {
      await audioRecorder.prepareToRecordAsync(RECORD_OPTIONS);
      if (!activeRef.current) return;
      audioRecorder.record();

      timerRef.current = setTimeout(async () => {
        if (!activeRef.current) return;
        try {
          await audioRecorder.stop();
          const uri = audioRecorder.uri;
          if (!uri || !activeRef.current) {
            if (activeRef.current) runLoop();
            return;
          }

          const b64 = await FileSystem.readAsStringAsync(uri, { encoding: "base64" });
          if (!activeRef.current) return;

          const resp = await fetch(`${BASE_URL}/api/patro/transcribe`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audioBase64: b64 }),
          });

          if (!activeRef.current) return;

          if (resp.ok) {
            const { transcript } = (await resp.json()) as { transcript: string };
            if (transcript && hasWakePhrase(transcript)) {
              await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              await stopWatching();
              onWakeWordDetected();
              return;
            }
          }

          if (activeRef.current) runLoop();
        } catch {
          if (activeRef.current) {
            timerRef.current = setTimeout(runLoop, 800);
          }
        }
      }, CLIP_MS);
    } catch {
      if (activeRef.current) {
        timerRef.current = setTimeout(runLoop, 1000);
      }
    }
  }, [audioRecorder, onWakeWordDetected, stopWatching]);

  const startWatching = useCallback(async () => {
    if (activeRef.current) return;
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) return;
    activeRef.current = true;
    setIsWatching(true);
    await runLoop();
  }, [runLoop]);

  useEffect(() => {
    if (wakeWordEnabled && !sessionActive) {
      startWatching();
    } else {
      stopWatching();
    }
    return () => { stopWatching(); };
  }, [wakeWordEnabled, sessionActive]);

  return { isWatching };
}
