import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import VoiceInput from "../VoiceInput.jsx";
import { transcribeWav } from "../../lib/transcriptionApi.js";

let dictation;

vi.mock("../useDictation.js", () => ({
  default: () => dictation,
}));

vi.mock("../../lib/transcriptionApi.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, transcribeWav: vi.fn() };
});

function wav(name = "speech.wav") {
  return new File(["wav audio"], name, { type: "audio/wav" });
}

async function chooseUpload(file = wav()) {
  fireEvent.click(screen.getByRole("tab", { name: /upload wav/i }));
  fireEvent.change(screen.getByLabelText("Choose a WAV file"), { target: { files: [file] } });
}

describe("VoiceInput", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dictation = {
      status: "idle",
      finalText: "",
      partialText: "",
      level: 0,
      error: null,
      start: vi.fn(),
      finish: vi.fn(),
      reset: vi.fn(),
    };
  });

  it("keeps live partials in the capture view until review", async () => {
    const onInsert = vi.fn();
    dictation.status = "recording";
    dictation.finalText = "hello";
    dictation.partialText = "wor";
    dictation.finish.mockResolvedValue("hello world");
    render(<VoiceInput onClose={vi.fn()} onInsert={onInsert} />);

    expect(screen.getByLabelText("Live transcript")).toHaveTextContent("hello wor");
    expect(onInsert).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /stop & review/i }));
    expect(await screen.findByLabelText("Transcript")).toHaveValue("hello world");
    fireEvent.click(screen.getByRole("button", { name: /insert at cursor/i }));
    expect(onInsert).toHaveBeenCalledWith("hello world", "insert");
  });

  it("transcribes an uploaded WAV and allows editing before insertion", async () => {
    const onInsert = vi.fn();
    transcribeWav.mockResolvedValue({ text: "heard words", words: [] });
    render(<VoiceInput onClose={vi.fn()} onInsert={onInsert} />);

    await chooseUpload();
    fireEvent.click(screen.getByRole("button", { name: "Transcribe" }));

    const review = await screen.findByLabelText("Transcript");
    fireEvent.change(review, { target: { value: "edited words" } });
    fireEvent.click(screen.getByRole("button", { name: /insert at cursor/i }));

    expect(transcribeWav).toHaveBeenCalledWith(expect.any(File), { signal: expect.any(AbortSignal) });
    expect(onInsert).toHaveBeenCalledWith("edited words", "insert");
  });

  it("offers new-document creation from the same review", async () => {
    const onInsert = vi.fn();
    dictation.status = "recording";
    dictation.finish.mockResolvedValue("a separate poem");
    render(<VoiceInput onClose={vi.fn()} onInsert={onInsert} />);

    fireEvent.click(screen.getByRole("button", { name: /stop & review/i }));
    await screen.findByLabelText("Transcript");
    fireEvent.click(screen.getByRole("button", { name: /new text/i }));

    expect(onInsert).toHaveBeenCalledWith("a separate poem", "new");
  });

  it("rejects non-WAV and oversized files before upload", async () => {
    render(<VoiceInput onClose={vi.fn()} onInsert={vi.fn()} />);
    await chooseUpload(wav("notes.mp3"));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a WAV file");
    expect(screen.getByRole("button", { name: "Transcribe" })).toBeDisabled();

    const large = wav();
    Object.defineProperty(large, "size", { value: 25 * 1024 * 1024 + 1 });
    fireEvent.change(screen.getByLabelText("Choose a WAV file"), { target: { files: [large] } });
    expect(screen.getByRole("alert")).toHaveTextContent("25 MiB");
    expect(transcribeWav).not.toHaveBeenCalled();
  });

  it("confirms before closing with captured input", async () => {
    const onClose = vi.fn();
    render(<VoiceInput onClose={onClose} onInsert={vi.fn()} />);
    await chooseUpload();

    fireEvent.click(screen.getByRole("button", { name: /close voice input/i }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /keep voice input/i }));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /close voice input/i }));
    fireEvent.click(screen.getByRole("button", { name: /discard & close/i }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(dictation.reset).toHaveBeenCalled();
  });

  it("uses replacement language and destination when text was selected", async () => {
    const onInsert = vi.fn();
    dictation.status = "recording";
    dictation.finish.mockResolvedValue("replacement");
    render(<VoiceInput onClose={vi.fn()} onInsert={onInsert} replaceSelection />);

    fireEvent.click(screen.getByRole("button", { name: /stop & review/i }));
    await screen.findByLabelText("Transcript");
    fireEvent.click(screen.getByRole("button", { name: /replace selection/i }));

    expect(onInsert).toHaveBeenCalledWith("replacement", "insert");
  });
});
