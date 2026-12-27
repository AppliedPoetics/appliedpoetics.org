const TRANSCRIPTION_BASE = "https://vosk.appliedpoetics.org";

export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

export function joinTranscriptSegments(segments) {
  return segments.map((segment) => segment.trim()).filter(Boolean).join(" ");
}

export async function transcribeWav(file, { signal } = {}) {
  const body = new FormData();
  body.append("audio", file, file.name || "recording.wav");

  const res = await fetch(`${TRANSCRIPTION_BASE}/v1/transcriptions`, {
    method: "POST",
    body,
    signal,
  });

  if (!res.ok) {
    let msg = `Transcription error ${res.status}`;
    try {
      const err = await res.json();
      msg = err.detail || err.error || msg;
    } catch {
      // Ignore an invalid error response and retain the HTTP status message.
    }
    const error = new Error(msg);
    error.status = res.status;
    throw error;
  }

  const data = await res.json();
  return {
    text: data.text || "",
    words: Array.isArray(data.words) ? data.words : [],
  };
}

function abortError() {
  const error = new Error("Dictation was cancelled.");
  error.name = "AbortError";
  return error;
}

function withTimeout(promise, milliseconds, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), milliseconds);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * One microphone/WebSocket dictation session.
 *
 * Audio is captured by /audio/pcm-worklet.js, which emits mono PCM s16le.
 * Partial messages replace one another; only final messages accumulate.
 */
export class DictationSession {
  constructor({ onPartial, onFinal, onLevel, onError } = {}) {
    this.onPartial = onPartial || (() => {});
    this.onFinal = onFinal || (() => {});
    this.onLevel = onLevel || (() => {});
    this.onError = onError || (() => {});
    this.segments = [];
    this.cancelled = false;
    this.finishing = false;
    this.ready = false;
    this.fatalError = null;
    this.reportedError = false;
  }

  get transcript() {
    return joinTranscriptSegments(this.segments);
  }

  _throwIfCancelled() {
    if (this.cancelled) throw abortError();
  }

  _fail(error) {
    if (!this.fatalError) this.fatalError = error;
    if (!this.ready && this.rejectReady) this.rejectReady(error);
    if (!this.cancelled && !this.reportedError) {
      this.reportedError = true;
      this.onError(error);
    }
  }

  _openSocket(sampleRate) {
    this.readyPromise = new Promise((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
    });
    this.closedPromise = new Promise((resolve) => {
      this.resolveClosed = resolve;
    });

    const url = `${TRANSCRIPTION_BASE.replace(/^http/, "ws")}/v1/transcriptions/stream?sample_rate=${sampleRate}`;
    this.socket = new WebSocket(url);
    this.socket.addEventListener("message", (event) => this._handleMessage(event));
    this.socket.addEventListener("error", () => {
      this._fail(new Error("Could not connect to the transcription service."));
    });
    this.socket.addEventListener("close", (event) => {
      this.closeEvent = event;
      this.resolveClosed();
      if (!this.ready) {
        this.rejectReady(new Error("The transcription service closed the connection."));
      }
      if (!this.cancelled && !this.finishing && !this.fatalError) {
        this._fail(new Error("The transcription connection closed unexpectedly."));
      }
    });
  }

  _handleMessage(event) {
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      this._fail(new Error("The transcription service returned an invalid response."));
      return;
    }

    if (message.type === "ready") {
      this.ready = true;
      this.resolveReady(message);
      return;
    }
    if (message.type === "partial") {
      this.onPartial(message.text || "");
      return;
    }
    if (message.type === "final") {
      if (message.text && message.text.trim()) this.segments.push(message.text);
      this.onPartial("");
      this.onFinal(this.transcript, Array.isArray(message.words) ? message.words : []);
      return;
    }
    if (message.type === "error") {
      this._fail(new Error(message.detail || "The transcription stream failed."));
    }
  }

  _startAudioGraph() {
    this.source = this.context.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(this.context, "pcm-encoder", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });
    this.node.port.onmessage = ({ data }) => {
      if (data.type === "audio") {
        this.onLevel(data.level || 0);
        if (this.socket?.readyState === WebSocket.OPEN && this.ready) {
          this.socket.send(data.buffer);
        }
      }
      if (data.type === "flushed" && this.resolveFlush) this.resolveFlush();
    };

    // Some browsers only run an AudioWorklet while it is connected to output.
    // The zero gain prevents microphone feedback; the processor emits silence.
    this.silentGain = this.context.createGain();
    this.silentGain.gain.value = 0;
    this.source.connect(this.node);
    this.node.connect(this.silentGain);
    this.silentGain.connect(this.context.destination);
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      throw new Error("Live dictation requires microphone access in a secure browser tab. You can still upload a WAV.");
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass || typeof AudioWorkletNode === "undefined" || typeof WebSocket === "undefined") {
      throw new Error("Live dictation is not supported in this browser. You can still upload a WAV.");
    }

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });
    this._throwIfCancelled();

    this.context = new AudioContextClass({ sampleRate: 16000, latencyHint: "interactive" });
    if (!this.context.audioWorklet) {
      throw new Error("Live dictation is not supported in this browser. You can still upload a WAV.");
    }
    await this.context.audioWorklet.addModule("/audio/pcm-worklet.js");
    this._throwIfCancelled();
    await this.context.resume();
    this._throwIfCancelled();

    // Browsers may ignore the requested 16 kHz rate. The service accepts the
    // actual hardware/context rate, so no lossy client-side resampling is needed.
    const sampleRate = Math.round(this.context.sampleRate);
    if (sampleRate < 8000 || sampleRate > 48000) {
      throw new Error(`This microphone's ${sampleRate} Hz sample rate is not supported. You can still upload a WAV.`);
    }

    this._openSocket(sampleRate);
    await withTimeout(this.readyPromise, 12000, "The transcription service took too long to respond.");
    this._throwIfCancelled();
    this._startAudioGraph();
    return { sampleRate };
  }

  async _flushAudio() {
    if (!this.node) return;
    const flushed = new Promise((resolve) => {
      this.resolveFlush = resolve;
    });
    this.node.port.postMessage({ type: "flush" });
    await withTimeout(flushed, 2000, "The microphone audio could not be finalized.");
  }

  async _stopAudio() {
    for (const item of [this.source, this.node, this.silentGain]) {
      try { item?.disconnect(); } catch { /* Already disconnected. */ }
    }
    this.source = null;
    this.node = null;
    this.silentGain = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.context && this.context.state !== "closed") {
      try { await this.context.close(); } catch { /* Already closed. */ }
    }
    this.context = null;
  }

  finish() {
    if (this.finishPromise) return this.finishPromise;
    this.finishing = true;
    // Flush the worklet before closing audio; its final audio frame is sent
    // before eof. _handleMessage still accepts final responses while finishing.
    this.finishPromise = (async () => {
      await this._flushAudio();
      this._throwIfCancelled();
      await this._stopAudio();
      this._throwIfCancelled();
      if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
        throw this.fatalError || new Error("The transcription connection is no longer open.");
      }
      this.socket.send("eof");
      await withTimeout(this.closedPromise, 15000, "The final transcript took too long to arrive.");
      this._throwIfCancelled();
      if (this.fatalError) throw this.fatalError;
      if (this.closeEvent && this.closeEvent.code !== 1000) {
        throw new Error("The transcription service could not finish this recording.");
      }
      return this.transcript;
    })();
    return this.finishPromise;
  }

  cancel() {
    this.cancelled = true;
    if (!this.ready && this.rejectReady) this.rejectReady(abortError());
    if (this.resolveFlush) this.resolveFlush();
    if (this.resolveClosed) this.resolveClosed();
    void this._stopAudio();
    if (this.socket && this.socket.readyState < WebSocket.CLOSING) {
      try { this.socket.close(1000, "Cancelled"); } catch { /* Already closed. */ }
    }
  }
}
