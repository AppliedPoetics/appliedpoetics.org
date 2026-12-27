import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DictationSession,
  joinTranscriptSegments,
  transcribeWav,
} from "../transcriptionApi.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("transcriptionApi", () => {
  it("joins finalized segments without empty entries", () => {
    expect(joinTranscriptSegments([" hello ", "", "world", "  ", "again"])).toBe("hello world again");
  });

  it("replaces partial text and accumulates only final segments", () => {
    const partials = [];
    const finals = [];
    const session = new DictationSession({
      onPartial: (text) => partials.push(text),
      onFinal: (text) => finals.push(text),
    });

    session._handleMessage({ data: JSON.stringify({ type: "partial", text: "hel" }) });
    session._handleMessage({ data: JSON.stringify({ type: "partial", text: "hello" }) });
    session._handleMessage({ data: JSON.stringify({ type: "final", text: "hello", words: [] }) });
    session._handleMessage({ data: JSON.stringify({ type: "partial", text: "wor" }) });
    session._handleMessage({ data: JSON.stringify({ type: "final", text: "world", words: [] }) });

    expect(partials).toEqual(["hel", "hello", "", "wor", ""]);
    expect(finals).toEqual(["hello", "hello world"]);
    expect(session.transcript).toBe("hello world");
  });

  it("gates microphone audio on ready and finishes with eof plus a final transcript", async () => {
    const track = { stop: vi.fn() };
    const stream = { getTracks: () => [track] };
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn().mockResolvedValue(stream) } });
    vi.stubGlobal("isSecureContext", true);

    class FakeAudioContext {
      constructor() {
        this.sampleRate = 16000;
        this.state = "suspended";
        this.destination = {};
        this.audioWorklet = { addModule: vi.fn().mockResolvedValue() };
      }
      async resume() { this.state = "running"; }
      async close() { this.state = "closed"; }
      createMediaStreamSource() { return { connect: vi.fn(), disconnect: vi.fn() }; }
      createGain() { return { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() }; }
    }

    class FakeWorkletNode {
      static instances = [];
      constructor() {
        this.port = {
          onmessage: null,
          postMessage: vi.fn(({ type }) => {
            if (type === "flush") queueMicrotask(() => this.port.onmessage({ data: { type: "flushed" } }));
          }),
        };
        FakeWorkletNode.instances.push(this);
      }
      connect() {}
      disconnect() {}
    }

    class FakeSocket {
      static OPEN = 1;
      static CLOSING = 2;
      static instances = [];
      constructor(url) {
        this.url = url;
        this.readyState = 0;
        this.sent = [];
        this.listeners = {};
        FakeSocket.instances.push(this);
      }
      addEventListener(type, listener) { this.listeners[type] = listener; }
      emit(type, event = {}) { this.listeners[type]?.(event); }
      send(data) { this.sent.push(data); }
      close(code = 1000) { this.readyState = 3; this.emit("close", { code }); }
    }

    vi.stubGlobal("AudioContext", FakeAudioContext);
    vi.stubGlobal("AudioWorkletNode", FakeWorkletNode);
    vi.stubGlobal("WebSocket", FakeSocket);

    const session = new DictationSession();
    const starting = session.start();
    await vi.waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
    const socket = FakeSocket.instances[0];
    expect(socket.url).toContain("sample_rate=16000");
    expect(FakeWorkletNode.instances).toHaveLength(0);

    socket.readyState = FakeSocket.OPEN;
    socket.emit("message", { data: JSON.stringify({ type: "ready", sample_rate: 16000 }) });
    await starting;
    expect(FakeWorkletNode.instances).toHaveLength(1);

    const node = FakeWorkletNode.instances[0];
    const pcm = new Int16Array([100, -100]).buffer;
    node.port.onmessage({ data: { type: "audio", buffer: pcm, level: 0.5 } });
    expect(socket.sent[0]).toBe(pcm);

    const finishing = session.finish();
    await vi.waitFor(() => expect(socket.sent).toContain("eof"));
    socket.emit("message", { data: JSON.stringify({ type: "final", text: "hello world", words: [] }) });
    socket.close(1000);

    await expect(finishing).resolves.toBe("hello world");
    expect(track.stop).toHaveBeenCalledOnce();
    expect(node.port.postMessage).toHaveBeenCalledWith({ type: "flush" });
  });

  it("uploads the WAV as multipart audio and returns transcript data", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ text: "hello world", words: [{ word: "hello" }] }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const file = new File(["wav"], "speech.wav", { type: "audio/wav" });

    const result = await transcribeWav(file);

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("https://vosk.appliedpoetics.org/v1/transcriptions");
    expect(options.method).toBe("POST");
    const uploaded = options.body.get("audio");
    expect(uploaded.name).toBe(file.name);
    expect(uploaded.size).toBe(file.size);
    expect(result.text).toBe("hello world");
    expect(result.words).toHaveLength(1);
  });

  it("surfaces the transcription service error detail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ detail: "Audio must be mono." }),
    }));

    await expect(transcribeWav(new File(["wav"], "speech.wav"))).rejects.toThrow("Audio must be mono.");
  });
});
