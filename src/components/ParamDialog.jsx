import React, { useState, useRef, useEffect } from "react";
import Button from "./Button.jsx";

export default function ParamDialog({ constraint, onConfirm, onClose }) {
  const [values, setValues] = useState(() => {
    const init = {};
    for (const p of constraint.params) {
      init[p.key] = p.default ?? "";
    }
    return init;
  });

  const firstRef = useRef(null);
  useEffect(() => {
    if (firstRef.current) {
      firstRef.current.focus();
      firstRef.current.select();
    }
  }, []);

  function update(key, val) {
    setValues((v) => ({ ...v, [key]: val }));
  }

  function submit() {
    const payload = {};
    for (const p of constraint.params) {
      const raw = values[p.key] ?? "";
      payload[p.key] = p.type === "number" ? Number(raw) || 0 : raw;
    }
    onConfirm(payload);
  }

  const titleId = `param-${constraint.id}-dialog-title`;
  const descriptionId = `param-${constraint.id}-dialog-description`;

  return (
    <div className="ws-scrim" onMouseDown={onClose}>
      <div
        className="ws-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="ws-dialog__h">
          <div className="t" id={titleId}>{constraint.name}</div>
          <div className="d" id={descriptionId}>{constraint.desc}</div>
        </div>
        <div className="ws-dialog__b">
          {constraint.params.map((p, i) => {
            const inputId = `param-${constraint.id}-field-${p.key}`;
            return (
              <div key={p.key} style={{ marginBottom: 12 }}>
                <label htmlFor={inputId}>{p.label}</label>
                <input
                  id={inputId}
                  ref={i === 0 ? firstRef : undefined}
                  className="ws-field"
                  value={values[p.key] ?? ""}
                  placeholder={p.placeholder}
                  type={p.type === "number" ? "number" : "text"}
                  onChange={(e) => update(p.key, e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submit()}
                />
              </div>
            );
          })}
        </div>
        <div className="ws-dialog__f">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" icon="dices" onClick={submit}>Run constraint</Button>
        </div>
      </div>
    </div>
  );
}
