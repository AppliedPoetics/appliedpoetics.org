/* Downmix microphone input and encode signed 16-bit little-endian PCM. */
class PcmEncoder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.pending = [];
    this.pendingLength = 0;
    this.chunkSamples = 4096;
    this.port.onmessage = ({ data }) => {
      if (data.type === "flush") {
        this._emit();
        this.port.postMessage({ type: "flushed" });
      }
    };
  }

  _emit() {
    if (!this.pendingLength) return;
    const pcm = new Int16Array(this.pendingLength);
    let offset = 0;
    for (const chunk of this.pending) {
      pcm.set(chunk, offset);
      offset += chunk.length;
    }
    let peak = 0;
    for (let i = 0; i < pcm.length; i += 1) {
      peak = Math.max(peak, Math.abs(pcm[i]) / 32768);
    }
    this.pending = [];
    this.pendingLength = 0;
    // A little visual gain makes ordinary speech visible without changing audio.
    const level = Math.min(1, peak * 3);
    this.port.postMessage({ type: "audio", buffer: pcm.buffer, level }, [pcm.buffer]);
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input.length || !input[0]?.length) return true;
    const mono = input[0];
    const channels = input.length;
    const encoded = new Int16Array(mono.length);

    for (let i = 0; i < mono.length; i += 1) {
      let sample = mono[i];
      if (channels > 1) {
        sample = 0;
        for (let channel = 0; channel < channels; channel += 1) {
          sample += input[channel][i] || 0;
        }
        sample /= channels;
      }
      sample = Math.max(-1, Math.min(1, sample));
      encoded[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }

    this.pending.push(encoded);
    this.pendingLength += encoded.length;
    if (this.pendingLength >= this.chunkSamples) this._emit();
    return true;
  }
}

registerProcessor("pcm-encoder", PcmEncoder);
