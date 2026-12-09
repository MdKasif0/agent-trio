"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Icon from "@/components/Icons";
import { parseSpokenEvent, type SpokenEvent } from "@/lib/voice";

/* Minimal typing for the Web Speech API (not in every TS DOM lib). */
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;
const getCtor = (): RecognitionCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
const noop = () => () => {};

type Phase = "idle" | "listening" | "done" | "error";

/** "Speak your event": the browser's speech recognition fills the form; parsing happens in code. */
export default function VoiceBrief({ disabled, onParsed }: { disabled?: boolean; onParsed: (fields: SpokenEvent, transcript: string) => void }) {
  const supported = useSyncExternalStore(noop, () => getCtor() !== null, () => false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [heard, setHeard] = useState("");
  const [note, setNote] = useState("");
  const recRef = useRef<Recognition | null>(null);
  const finalRef = useRef("");

  useEffect(() => () => recRef.current?.abort(), []);

  if (!supported) return null;

  const stop = () => recRef.current?.stop();
  const start = () => {
    const Ctor = getCtor();
    if (!Ctor) return;
    recRef.current?.abort();
    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    finalRef.current = "";
    setHeard("");
    setNote("");
    setPhase("listening");
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalRef.current += r[0].transcript;
        else interim += r[0].transcript;
      }
      setHeard((finalRef.current + interim).trim());
    };
    rec.onerror = (e) => {
      setPhase("error");
      setNote(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Microphone access is blocked. Allow it in the browser's address bar, or type instead."
          : e.error === "no-speech"
            ? "Didn't catch that. Tap the mic and try again."
            : "Voice input stopped. Tap the mic to try again.",
      );
    };
    rec.onend = () => {
      recRef.current = null;
      const said = finalRef.current.trim();
      if (!said) {
        setPhase((p) => (p === "error" ? p : "idle"));
        return;
      }
      const fields = parseSpokenEvent(said);
      const n = Object.keys(fields).length;
      onParsed(fields, said);
      setPhase("done");
      setNote(n ? `Filled ${n} field${n === 1 ? "" : "s"} from what you said. Check them below.` : "Heard you, but couldn't find event details. Try the example.");
    };
    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setPhase("error");
      setNote("Voice input couldn't start. Type instead.");
    }
  };

  const listening = phase === "listening";
  return (
    <div className={`voice-brief ${listening ? "is-listening" : ""}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={listening ? stop : start}
        aria-pressed={listening}
        aria-label="Speak your event"
        title={listening ? "Stop listening" : "Speak your event"}
        className="voice-mic"
      >
        <span className="voice-ring" aria-hidden="true" />
        <Icon name="mic" className="relative h-[18px] w-[18px]" />
      </button>
      <div className="min-w-0 flex-1" aria-live="polite">
        <p className="text-[13.5px] font-medium text-ink">{listening ? "Listening…" : "Speak your event"}</p>
        <p className="truncate text-[12.5px] text-ink-3">
          {heard ? <span className="text-ink-2">“{heard}”</span> : note || "Try: “Birthday for 30 kids in Pune, ₹20,000, next Saturday from 4 to 8 pm”"}
        </p>
        {heard && note && phase !== "listening" ? <p className={`mt-0.5 text-[12px] ${phase === "error" ? "text-bad" : "text-ok"}`}>{note}</p> : null}
      </div>
      {listening ? (
        <span className="voice-bars" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      ) : null}
    </div>
  );
}
