import React from "react";
import Icon from "./Icon.jsx";
import Button from "./Button.jsx";

export default function TopBar({
  title,
  words,
  chars,
  onOpenPalette,
  onOpenVoice,
  voiceOpen,
  onOpenTurco,
  turcoOpen,
  onToggleLog,
  logOpen,
  lineNumbers,
  onToggleLineNumbers,
  onToggleRevisions,
  revOpen,
  onSave,
  saving,
  sidePinned,
  onToggleSide,
}) {
  return (
    <header className={`ws-top${sidePinned ? " side-pinned" : ""}`}>
      <div className="ws-top__crumb">
        <Icon name="folder" size={14} />
        <span>Workspace</span>
        <Icon name="chevron-right" size={13} />
      </div>
      <div className="ws-top__title">{title}</div>

      <div className="ws-top__spacer" />

      <div className="ws-top__count">
        <span>{words} WORDS</span>
        <span>{chars} CHARS</span>
      </div>

      <div className="ws-top__btns">
        <Button variant="ghost" icon="panel-left" onClick={onToggleSide} className="ws-top__side" aria-label="Documents" title="Documents" />
        <Button variant="ghost" icon="terminal-square" onClick={onOpenPalette} aria-label="Constraints" title="Constraints">
          <span className="btn-lbl">Constraints</span>
          <span className="btn-kbd"><kbd style={{ font: "var(--t-mono-sm)", color: "var(--fg-4)", marginLeft: 4 }}>⌘K</kbd></span>
        </Button>
        <Button variant={voiceOpen ? "ink" : "ghost"} icon="mic" onClick={onOpenVoice} aria-label="Voice" aria-pressed={voiceOpen} title="Voice input">
          <span className="btn-lbl">Voice</span>
        </Button>
        <Button variant={turcoOpen ? "ink" : "ghost"} icon="sparkles" onClick={onOpenTurco} aria-label="Turco" aria-pressed={turcoOpen} title="Ask Turco or propose poetic forms">
          <span className="btn-lbl">Turco</span>
        </Button>
        <Button
          variant={lineNumbers ? "ink" : "ghost"}
          icon="list-ordered"
          onClick={onToggleLineNumbers}
          aria-label="Lines"
          aria-pressed={lineNumbers}
          title="Line numbers"
        >
          <span className="btn-lbl">Lines</span>
        </Button>
        <Button
          variant={logOpen ? "ink" : "ghost"}
          icon="dices"
          onClick={onToggleLog}
          aria-label="Changes"
          aria-pressed={logOpen}
          title="Changes"
        >
          <span className="btn-lbl">Changes</span>
        </Button>
        <Button
          variant={revOpen ? "ink" : "ghost"}
          icon="rotate-3d"
          onClick={onToggleRevisions}
          aria-label="Revisions"
          aria-pressed={revOpen}
          title="Revisions"
        >
          <span className="btn-lbl">Revisions</span>
        </Button>
        <Button variant="primary" icon="save" onClick={onSave} aria-label={saving ? "Saving" : "Save"} title="Save">
          <span className="btn-lbl">{saving ? "Saving…" : "Save"}</span>
        </Button>
      </div>
    </header>
  );
}
