import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

let Speech: any = null;
try {
  // Keep the native module optional so unsupported builds can still launch.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Speech = require("expo-speech-recognition");
} catch {
  console.log("Speech module not in this build");
}
const Module = Speech?.ExpoSpeechRecognitionModule;
const useSpeechEvent: (name: string, cb: (e: any) => void) => void =
  Speech?.useSpeechRecognitionEvent ?? (() => {});

export function useVoiceCommands(
  onSpeech: (spoken: string) => void,
  autoStart = true,
) {
  const [listening, setListening] = useState(false);
  const [starting, setStarting] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const callback = useRef(onSpeech);
  const wantListening = useRef(false);
  const voiceAvailable = !!Module;

  useEffect(() => {
    callback.current = onSpeech;
  }, [onSpeech]);

  const begin = useCallback(() => {
    try {
      Module?.start({ lang: "en-IN", interimResults: true, continuous: true });
    } catch (e) {
      console.log("Speech start failed:", e);
      setStarting(false);
    }
  }, []);

  useSpeechEvent("start", () => {
    setStarting(false);
    setListening(true);
    setVoiceMessage(null);
  });
  useSpeechEvent("end", () => {
    setListening(false);
    if (wantListening.current) setTimeout(begin, 400);
  });
  useSpeechEvent("result", (e) => {
    const t = e.results?.[0]?.transcript;
    if (e.isFinal && t) callback.current(t);
  });
  useSpeechEvent("error", (e) => {
    console.log("Speech error:", e.error, e.message);
    if (e.error !== "no-speech" && e.error !== "speech-timeout") {
      wantListening.current = false;
      setVoiceMessage("Voice error: " + e.error);
    }
    setStarting(false);
    setListening(false);
  });

  const startListening = useCallback(async () => {
    if (!Module) {
      setVoiceMessage("Voice input is not available in this build");
      return;
    }
    try {
      setStarting(true);
      const perm = await Module.requestPermissionsAsync();
      if (!perm?.granted) {
        setStarting(false);
        setVoiceMessage("Microphone permission is required");
        return;
      }
      wantListening.current = true;
      begin();
    } catch (error) {
      setStarting(false);
      console.log("Speech recognition unavailable:", error);
    }
  }, [begin]);

  const stopListening = useCallback(() => {
    wantListening.current = false;
    Module?.stop();
  }, []);

  const toggleListening = useCallback(() => {
    if (wantListening.current) stopListening();
    else void startListening();
  }, [startListening, stopListening]);

  useEffect(() => {
    if (!autoStart) return;
    void Promise.resolve().then(startListening);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void Promise.resolve().then(startListening);
      else stopListening();
    });
    return () => sub.remove();
  }, [autoStart, startListening, stopListening]);

  return {
    listening,
    starting,
    voiceAvailable,
    voiceMessage,
    startListening,
    stopListening,
    toggleListening,
  };
}
