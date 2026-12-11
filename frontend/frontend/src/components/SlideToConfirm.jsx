import { useEffect, useRef, useState } from "react";

const THUMB = 52; // thumb size in px
const PAD = 4;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export default function SlideToConfirm({
  label = "Slide to pay",
  confirmingLabel = "Paying…",
  doneLabel = "Paid ✓",
  onConfirm = () => wait(1200),
  resetAfter = 2600, // ms; null = stay done
  disabled = false,
  className = "",
}) {
  const trackRef = useRef(null);
  const dragRef = useRef(null);
  const timerRef = useRef(null);
  const mountedRef = useRef(true);
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState("idle"); // idle | confirming | done

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(timerRef.current);
    };
  }, []);

  const maxX = () =>
    trackRef.current ? trackRef.current.clientWidth - THUMB - PAD * 2 : 0;
  const busy = phase !== "idle";

  async function complete() {
    if (disabled || busy) return;
    setDragging(false);
    setX(maxX());
    setPhase("confirming");
    try {
      await onConfirm();
      if (!mountedRef.current) return;
      setPhase("done");
      if (resetAfter !== null) {
        timerRef.current = setTimeout(() => {
          setPhase("idle");
          setX(0);
        }, resetAfter);
      }
    } catch {
      // Rejected promise: send the thumb back to the start
      if (!mountedRef.current) return;
      setPhase("idle");
      setX(0);
    }
  }

  function onPointerDown(e) {
    if (disabled || busy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startPos: x };
    setDragging(true);
  }

  function onPointerMove(e) {
    if (!dragRef.current) return;
    const next = dragRef.current.startPos + (e.clientX - dragRef.current.startX);
    setX(Math.min(Math.max(next, 0), maxX()));
  }

  function onPointerUp() {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragging(false);
    if (x >= maxX() * 0.9) complete();
    else setX(0);
  }

  function onKeyDown(e) {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") {
      e.preventDefault();
      complete();
    }
  }

  const max = maxX() || 1;
  const progress = phase === "idle" ? Math.min(x / max, 1) : 1;
  const text = phase === "idle" ? label : phase === "confirming" ? confirmingLabel : doneLabel;
  const anim = dragging ? "" : "stc-animate";

  return (
    <div
      ref={trackRef}
      className={`stc ${disabled ? "stc-disabled" : ""} ${phase === "done" ? "stc-done" : ""} ${className}`}
    >
      <div className={`stc-fill ${anim}`} style={{ width: x + THUMB + PAD * 2 }} />
      <span className="stc-label" style={{ opacity: phase === "idle" ? 1 - progress : 1 }}>
        {text}
      </span>
      <button
        type="button"
        className={`stc-thumb ${anim}`}
        style={{ transform: `translateX(${x}px)` }}
        disabled={disabled}
        aria-label={label}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        {phase === "idle" && "➜"}
        {phase === "confirming" && <span className="stc-spinner" />}
        {phase === "done" && "✓"}
      </button>
    </div>
  );
}