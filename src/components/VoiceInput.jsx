import React, { useEffect, useRef, useState } from "react";
import Icon from "./Icon.jsx";
import useDictation from "./useDictation.js";
import { MAX_AUDIO_BYTES, transcribeWav } from "../lib/transcriptionApi.js";

function RecordingTimer() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  const minutes = Math.floor(seconds / 60);
  return <span className="ws-voice__timer">{String(minutes).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}</span>;
}

function fileSize(bytes) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function VoiceInput({ onClose, onInsert, replaceSelection = false }) {
  const dictation = useDictation();
  const [mode, setMode] = useState("dictate");
  const [pendingMode, setPendingMode] = useState(null);
  const [review, setReview] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const fileInputRef = useRef(null);
  const uploadAbortRef = useRef(null);

  const capturing = ["starting", "recording", "finishing"].includes(dictation.status);
  const hasCapture = capturing || uploading || review || Boolean(file || transcript || dictation.finalText || dictation.partialText);

  useEffect(() => () => uploadAbortRef.current?.abort(), []);

  function clearSession() {
    uploadAbortRef.current?.abort();
    uploadAbortRef.current = null;
    dictation.reset();
    setReview(false);
    setTranscript("");
    setFile(null);
    setUploading(false);
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function requestClose() {
    if (hasCapture) setConfirmation("close");
    else onClose();
  }

  function requestReset() {
    if (hasCapture) setConfirmation("reset");
    else clearSession();
  }

  function requestMode(nextMode) {
    if (nextMode === mode) return;
    if (hasCapture) {
      setPendingMode(nextMode);
      setConfirmation("mode");
    } else {
      clearSession();
      setMode(nextMode);
    }
  }

  function confirmDiscard() {
    const action = confirmation;
    clearSession();
    setConfirmation(null);
    if (action === "close") onClose();
    if (action === "mode" && pendingMode) setMode(pendingMode);
    setPendingMode(null);
  }

  async function finishDictation() {
    const text = await dictation.finish();
    if (text !== null) {
      setTranscript(text);
      setReview(true);
    }
  }

  function chooseFile(selected) {
    if (uploading) return;
    setUploadError(null);
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith(".wav")) {
      setFile(null);
      setUploadError("Choose a WAV file. Other audio formats are not supported yet.");
      return;
    }
    if (!selected.size) {
      setFile(null);
      setUploadError("That file is empty. Choose a WAV containing recorded audio.");
      return;
    }
    if (selected.size > MAX_AUDIO_BYTES) {
      setFile(null);
      setUploadError("That WAV is larger than the 25 MiB upload limit.");
      return;
    }
    setFile(selected);
  }

  async function uploadFile() {
    if (!file || uploading) return;
    const controller = new AbortController();
    uploadAbortRef.current = controller;
    setUploading(true);
    setUploadError(null);
    try {
      const result = await transcribeWav(file, { signal: controller.signal });
      setTranscript(result.text);
      setReview(true);
    } catch (error) {
      if (error.name !== "AbortError") {
        setUploadError(error.message || "The WAV could not be transcribed. Check the file and try again.");
      }
    } finally {
      if (uploadAbortRef.current === controller) {
        uploadAbortRef.current = null;
        setUploading(false);
      }
    }
  }

  const insertLabel = replaceSelection ? "Replace selection" : "Insert at cursor";
  const confirmationCopy = confirmation === "mode"
    ? { title: "Change input method?", body: "The current audio and transcript will be discarded.", action: "Discard & switch" }
    : { title: "Discard voice input?", body: "The current audio and transcript will be discarded. Your draft will not change.", action: confirmation === "close" ? "Discard & close" : "Discard" };

  return (
    <section
      className="ws-voice"
      role="dialog"
      aria-modal="false"
      aria-labelledby="ws-voice-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          if (confirmation) setConfirmation(null);
          else requestClose();
        }
      }}
    >
      <header className="ws-voice__head">
        <div>
          <h2 id="ws-voice-title">{review ? "Review transcript" : "Voice input"}</h2>
          <p>{review ? "Edit the text before adding it to your draft." : "Speak or upload audio. Review before adding anything to your draft."}</p>
        </div>
        <button type="button" className="ws-btn ws-btn--icon ws-voice__close" onClick={requestClose} aria-label="Close voice input" title="Close">
          <Icon name="x" size={16} />
        </button>
      </header>

      {!review && (
        <div className="ws-voice__tabs" role="tablist" aria-label="Voice input method">
          <button type="button" role="tab" aria-selected={mode === "dictate"} className={mode === "dictate" ? "on" : ""} onClick={() => requestMode("dictate")}>
            <Icon name="mic" size={14} /> Dictate
          </button>
          <button type="button" role="tab" aria-selected={mode === "upload"} className={mode === "upload" ? "on" : ""} onClick={() => requestMode("upload")}>
            <Icon name="upload" size={14} /> Upload WAV
          </button>
        </div>
      )}

      <div className="ws-voice__body">
        {review ? (
          <>
            <label className="ws-voice__label" htmlFor="ws-voice-transcript">Transcript</label>
            <textarea
              id="ws-voice-transcript"
              className="ws-voice__review"
              value={transcript}
              onChange={(event) => setTranscript(event.target.value)}
              placeholder="No speech was detected. You can type or edit the transcript here."
              autoFocus
            />
          </>
        ) : mode === "dictate" ? (
          <>
            {(dictation.status === "idle" || dictation.status === "error" || dictation.status === "complete") && (
              <div className="ws-voice__ready">
                <div className="ws-voice__mic"><Icon name="mic" size={25} /></div>
                <h3>Dictate into the lab</h3>
                <p>Your draft stays untouched while you speak.</p>
                {dictation.error && <div className="ws-voice__error" role="alert">{dictation.error}</div>}
                <button type="button" className="ws-btn ws-btn--primary" onClick={dictation.start}>
                  <Icon name="mic" size={15} /> {dictation.status === "error" ? "Try dictation again" : "Start dictation"}
                </button>
                {dictation.status === "error" && dictation.finalText && (
                  <button type="button" className="ws-btn ws-btn--ghost" onClick={() => { setTranscript(dictation.finalText); setReview(true); }}>
                    Review captured text
                  </button>
                )}
              </div>
            )}

            {dictation.status === "starting" && (
              <div className="ws-voice__ready" role="status">
                <span className="ws-voice__spinner" />
                <h3>Setting up your microphone…</h3>
                <p>Allow microphone access if your browser asks.</p>
              </div>
            )}

            {(dictation.status === "recording" || dictation.status === "finishing") && (
              <div className="ws-voice__capture">
                <div className="ws-voice__status">
                  <span className={`ws-voice__live${dictation.status === "finishing" ? " finishing" : ""}`} />
                  <span>{dictation.status === "finishing" ? "FINISHING" : "LISTENING"}</span>
                  <RecordingTimer />
                </div>
                <div className="ws-voice__level" aria-label="Microphone input level">
                  <span style={{ transform: `scaleX(${dictation.level})` }} />
                </div>
                <div className="ws-voice__live-text" aria-live="polite" aria-label="Live transcript">
                  {dictation.finalText || dictation.partialText ? (
                    <>
                      <span>{dictation.finalText}</span>
                      {dictation.finalText && dictation.partialText && " "}
                      <span className="partial">{dictation.partialText}</span>
                    </>
                  ) : (
                    <span className="placeholder">Listening for speech…</span>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="ws-voice__upload">
            <input
              ref={fileInputRef}
              className="ws-voice__file-input"
              type="file"
              accept=".wav,audio/wav,audio/x-wav,audio/wave"
              aria-label="Choose a WAV file"
              disabled={uploading}
              onChange={(event) => chooseFile(event.target.files?.[0])}
            />
            <button
              type="button"
              className="ws-voice__drop"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => { event.preventDefault(); event.currentTarget.classList.add("dragging"); }}
              onDragLeave={(event) => event.currentTarget.classList.remove("dragging")}
              onDrop={(event) => {
                event.preventDefault();
                event.currentTarget.classList.remove("dragging");
                chooseFile(event.dataTransfer.files?.[0]);
              }}
            >
              <Icon name="upload" size={24} />
              <strong>Drop a WAV here, or choose a file</strong>
              <span>Uncompressed mono · 16-bit PCM · up to 25 MiB</span>
            </button>
            {file && (
              <div className="ws-voice__file">
                <Icon name="file-audio" size={19} />
                <div><strong>{file.name}</strong><span>{fileSize(file.size)}</span></div>
                <button type="button" onClick={() => { setFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }} aria-label="Remove selected WAV" title="Remove file" disabled={uploading}>
                  <Icon name="x" size={14} />
                </button>
              </div>
            )}
            {uploadError && <div className="ws-voice__error" role="alert">{uploadError}</div>}
          </div>
        )}
      </div>

      {!review && (
        <footer className="ws-voice__foot">
          <span className="ws-voice__privacy">Audio is processed temporarily, not stored.</span>
          <div className="ws-voice__actions">
            {capturing && <button type="button" className="ws-btn ws-btn--ghost" onClick={requestReset}>Discard</button>}
            {mode === "dictate" && (dictation.status === "recording" || dictation.status === "finishing") && (
              <button type="button" className="ws-btn ws-btn--primary" onClick={finishDictation} disabled={dictation.status === "finishing"}>
                <Icon name="square" size={12} /> {dictation.status === "finishing" ? "Finishing…" : "Stop & review"}
              </button>
            )}
            {mode === "dictate" && dictation.status === "starting" && (
              <button type="button" className="ws-btn ws-btn--primary" disabled>Connecting…</button>
            )}
            {mode === "upload" && (
              <button type="button" className="ws-btn ws-btn--primary" onClick={uploadFile} disabled={!file || uploading}>
                {uploading ? <span className="ws-voice__spinner small" /> : <Icon name="upload" size={14} />}
                {uploading ? "Transcribing…" : "Transcribe"}
              </button>
            )}
          </div>
        </footer>
      )}

      {review && (
        <footer className="ws-voice__foot ws-voice__review-foot">
          <button type="button" className="ws-btn ws-btn--ghost" onClick={requestReset}>
            <Icon name="arrow-left" size={14} /> Back
          </button>
          <div className="ws-voice__actions">
            <button type="button" className="ws-btn ws-btn--ghost" onClick={() => onInsert(transcript.trim(), "new")} disabled={!transcript.trim()}>
              <Icon name="plus" size={14} /> New text
            </button>
            <button type="button" className="ws-btn ws-btn--primary" onClick={() => onInsert(transcript.trim(), "insert")} disabled={!transcript.trim()}>
              {insertLabel}
            </button>
          </div>
        </footer>
      )}

      {confirmation && (
        <div className="ws-voice__confirm" role="alertdialog" aria-modal="false" aria-labelledby="ws-voice-confirm-title">
          <Icon name="mic" size={22} />
          <h3 id="ws-voice-confirm-title">{confirmationCopy.title}</h3>
          <p>{confirmationCopy.body}</p>
          <div>
            <button type="button" className="ws-btn ws-btn--ghost" onClick={() => { setConfirmation(null); setPendingMode(null); }} autoFocus>Keep voice input</button>
            <button type="button" className="ws-btn ws-btn--primary" onClick={confirmDiscard}>{confirmationCopy.action}</button>
          </div>
        </div>
      )}
    </section>
  );
}
