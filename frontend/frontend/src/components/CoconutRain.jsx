import { useEffect, useRef } from "react";
import Matter from "matter-js";

const MAX = 36; // max coconuts on screen

function drawCoconut(ctx, body) {
  const r = body.circleRadius;
  ctx.save();
  ctx.translate(body.position.x, body.position.y);
  ctx.rotate(body.angle);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = "#6b4423";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#4a2e16";
  ctx.stroke();
  
    // green leaves on top (same as the mascot)
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.82);
  ctx.quadraticCurveTo(-r * 0.2, -r * 1.25, -r * 0.55, -r * 1.12);
  ctx.moveTo(0, -r * 0.82);
  ctx.quadraticCurveTo(r * 0.2, -r * 1.3, r * 0.6, -r * 1.12);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#2f6b3a";
  ctx.lineCap = "round";
  ctx.stroke();

  // eyes
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(-r * 0.32, -r * 0.15, r * 0.17, r * 0.22, 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.32, -r * 0.15, r * 0.17, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2b2b2b";
  ctx.beginPath();
  ctx.arc(-r * 0.28, -r * 0.1, r * 0.08, 0, Math.PI * 2);
  ctx.arc(r * 0.36, -r * 0.1, r * 0.08, 0, Math.PI * 2);
  ctx.fill();
  // smile
  ctx.beginPath();
  ctx.arc(0, r * 0.15, r * 0.35, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#faf3e3";
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

export default function CoconutRain() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const { Engine, Bodies, Composite, Mouse, MouseConstraint } = Matter;
    const dpr = window.devicePixelRatio || 1;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const engine = Engine.create();
    let walls = [];
    let width = 0;
    let height = 0;

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      Composite.remove(engine.world, walls);
      const t = 100;
      const opts = { isStatic: true };
      walls = [
        Bodies.rectangle(width / 2, height + t / 2, width * 2, t, opts), // floor
        Bodies.rectangle(-t / 2, height / 2, t, height * 4, opts),       // left
        Bodies.rectangle(width + t / 2, height / 2, t, height * 4, opts), // right
      ];
      Composite.add(engine.world, walls);
    }
    resize();
    window.addEventListener("resize", resize);

    function spawn(x) {
      const coconuts = engine.world.bodies.filter((b) => !b.isStatic);
      if (coconuts.length >= MAX) Composite.remove(engine.world, coconuts[0]);
      const r = 22 + Math.random() * 14;
      const px = x ?? r + Math.random() * (width - r * 2);
      const body = Bodies.circle(px, -r * 2, r, { restitution: 0.5, friction: 0.1 });
      Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.2);
      Composite.add(engine.world, body);
    }

    // Drag and throw with mouse or finger
    const mouse = Mouse.create(canvas);
    mouse.pixelRatio = dpr;
    mouse.element.removeEventListener("mousewheel", mouse.mousewheel);
    mouse.element.removeEventListener("DOMMouseScroll", mouse.mousewheel);
    const drag = MouseConstraint.create(engine, {
      mouse,
      constraint: { stiffness: 0.2, render: { visible: false } },
    });
    Composite.add(engine.world, drag);

    // Tap empty space = drop a coconut there
    const onDown = () => {
      if (!drag.body) spawn(mouse.position.x);
    };
    canvas.addEventListener("pointerdown", onDown);

    // Rain in (skipped if the user prefers reduced motion)
    let count = 0;
    const rain = reduceMotion
      ? null
      : setInterval(() => {
          spawn();
          count += 1;
          if (count >= 24) clearInterval(rain);
        }, 350);

    let raf;
    function loop() {
      Engine.update(engine, 1000 / 60);
      ctx.clearRect(0, 0, width, height);
      engine.world.bodies.forEach((b) => !b.isStatic && drawCoconut(ctx, b));
      raf = requestAnimationFrame(loop);
    }
    loop();

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(rain);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", onDown);
      Composite.clear(engine.world);
      Engine.clear(engine);
    };
  }, []);

  return <canvas ref={canvasRef} className="coconut-canvas" aria-hidden="true" />;
}