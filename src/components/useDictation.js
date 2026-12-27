import { useCallback, useEffect, useRef, useState } from "react";
import { DictationSession } from "../lib/transcriptionApi.js";

function microphoneError(error) {
  if (error?.name === "NotAllowedError" || error?.name === "SecurityError") {
    return "Microphone permission was denied. Allow access in your browser, or upload a WAV instead.";
  }
  if (error?.name === "NotFoundError" || error?.name === "DevicesNotFoundError") {
    return "No microphone was found. Connect one, or upload a WAV instead.";
  }
  return error?.message || "Dictation could not be started.";
}

export default function useDictation() {
  const sessionRef = useRef(null);
  const mountedRef = useRef(true);
  const [status, setStatus] = useState("idle");
  const [finalText, setFinalText] = useState("");
  const [partialText, setPartialText] = useState("");
  const [level, setLevel] = useState(0);
  const [error, setError] = useState(null);

  const start = useCallback(async () => {
    sessionRef.current?.cancel();
    setStatus("starting");
    setFinalText("");
    setPartialText("");
    setLevel(0);
    setError(null);

    const session = new DictationSession({
      onPartial: (text) => {
        if (mountedRef.current) setPartialText(text);
      },
      onFinal: (text) => {
        if (mountedRef.current) {
          setFinalText(text);
          setPartialText("");
        }
      },
      onLevel: (value) => {
        if (mountedRef.current) setLevel(value);
      },
      onError: (err) => {
        if (!session.cancelled) {
          session.cancel();
          if (mountedRef.current) {
            setStatus("error");
            setError(microphoneError(err));
          }
        }
      },
    });
    sessionRef.current = session;

    try {
      await session.start();
      if (mountedRef.current && sessionRef.current === session) setStatus("recording");
    } catch (err) {
      session.cancel();
      if (mountedRef.current && sessionRef.current === session && err.name !== "AbortError") {
        setStatus("error");
        setError(microphoneError(err));
      }
    }
  }, []);

  const finish = useCallback(async () => {
    const session = sessionRef.current;
    if (!session) return null;
    setStatus("finishing");
    setLevel(0);
    try {
      const transcript = await session.finish();
      if (mountedRef.current && sessionRef.current === session) setStatus("complete");
      return transcript;
    } catch (err) {
      session.cancel();
      if (mountedRef.current && sessionRef.current === session && err.name !== "AbortError") {
        setStatus("error");
        setError(microphoneError(err));
      }
      return null;
    }
  }, []);

  const reset = useCallback(() => {
    sessionRef.current?.cancel();
    sessionRef.current = null;
    setStatus("idle");
    setFinalText("");
    setPartialText("");
    setLevel(0);
    setError(null);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionRef.current?.cancel();
    };
  }, []);

  return { status, finalText, partialText, level, error, start, finish, reset };
}
