"use client";

/*
 * ScrollSilk — the page-wide atmosphere, in the spirit of lamalama.com.
 *
 * One fixed, full-viewport WebGL canvas sits behind every section and
 * reacts to two hands at once:
 *
 *   · the cursor — moving the pointer bends the sampling domain, so
 *     the silk parts around your hand like pushing into a fluid;
 *   · the scroll — page progress drifts the whole field downward like
 *     a slow parallax, and scroll *velocity* pushes a travelling wave
 *     through the fabric: the faster you scroll, the harder the silk
 *     ripples, surges brighter and accelerates its deep flow. Stop
 *     scrolling and everything settles back, smoothly.
 *
 * No stars, no scanlines, no neon — the fabric itself is the story.
 *
 * The buffer renders at a bounded resolution and is upscaled by the
 * GPU — the content is low-frequency, so it stays smooth and cheap.
 *
 * Dependency-free · DPR-aware · pauses on hidden tab · falls back to a
 * static CSS nebula when WebGL is unavailable or reduced motion is set.
 */

import { useEffect, useRef } from "react";

const VERT_SRC = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2  uRes;
uniform float uTime;
uniform vec2  uMouse;
uniform float uMVel;
uniform vec2  uMDir;
uniform float uScrollVel;   /* smoothed scroll speed 0..~1.6   */
uniform float uScrollDir;   /* smoothed direction  -1..1       */
uniform float uScrollPos;   /* smoothed page progress 0..1     */

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.45);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

/* 4-octave fbm — the deep flow */
float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * vnoise(p);
    p = rot * p * 2.02 + vec2(3.7, 1.3);
    amp *= 0.52;
  }
  return v;
}

/* 2-octave fbm — fine filaments, cheap */
float fbm2(vec2 p) {
  float v = 0.5 * vnoise(p);
  v += 0.25 * vnoise(p * 2.03 + vec2(1.7, 9.2));
  return v;
}

/* one aurora curtain — a gaussian band around a noisy drifting curve */
float curtain(vec2 p, float baseY, float thick, float freq, float speed, float phase, float seed, float sv) {
  float t = uTime * speed;
  float curve = baseY
    + (0.055 + sv * 0.048) * sin(p.x * freq + t + phase)
    + (0.030 + sv * 0.026) * sin(p.x * freq * 2.31 - t * 0.72 + phase * 1.7)
    + 0.020 * sin(p.x * freq * 4.90 + t * 1.30 + phase * 3.1)
    + (fbm2(vec2(p.x * freq * 0.9 + seed, t * 0.35 + seed)) - 0.5) * (0.16 + sv * 0.10);
  float d = p.y - curve;
  float band = exp(-(d * d) / (thick * thick));
  float fil = fbm2(vec2(p.x * 7.0 + seed * 9.0, uTime * 0.16 + seed * 3.0));
  return band * (0.45 + 0.55 * fil);
}

void main() {
  vec2 res = uRes;
  vec2 p = (gl_FragCoord.xy - 0.5 * res) / res.y;
  float t = uTime;
  float sv = uScrollVel;
  float sd = uScrollDir;

  /* --- the page travels: progress drifts the whole field downward --- */
  vec2 ps = p + vec2(uScrollPos * 0.42, uScrollPos * 0.85);

  /* --- scrolling pushes a travelling wave through the silk --- */
  if (sv > 0.002) {
    float travel = t * (1.4 + sv * 6.5) * (sd >= 0.0 ? 1.0 : -1.0);
    float w1 = sin(ps.y * 5.2 - travel + ps.x * 2.3);
    float w2 = sin(ps.y * 9.4 + travel * 1.35 - ps.x * 3.1);
    float wave = w1 * 0.62 + w2 * 0.38;
    ps += vec2(wave * sv * 0.11, wave * sv * 0.05);
  }

  /* --- the cursor pushes the fluid: bend the sampling domain --- */
  vec2 m = (uMouse - 0.5 * res) / res.y;
  vec2 dm = ps - m;
  float md = length(dm);
  float reach = exp(-md * md * 14.0);
  vec2 radial = dm / max(md, 1e-4);
  vec2 warp = (radial * 0.8 + uMDir * 1.1 * uMVel) * reach * (0.030 + uMVel * 0.075);
  vec2 pw = ps - warp;

  /* --- slow flow: the whole sky drifts like deep water; scroll accelerates it --- */
  float ft = t * 0.05 + sv * 0.9;
  vec2 q = vec2(fbm(pw * 1.4 + vec2(0.0, ft)), fbm(pw * 1.4 + vec2(5.2, 1.3 - ft)));
  float flow = fbm(pw * 1.6 + 2.4 * q + vec2(ft * 0.8, -ft * 0.5));

  /* --- warm black pooling into deep royal --- */
  vec3 col = mix(vec3(0.026, 0.013, 0.058), vec3(0.014, 0.007, 0.034), smoothstep(-0.5, 0.5, pw.y));
  col += vec3(0.062, 0.032, 0.128) * flow * 0.55;

  /* --- royal silk curtains (they surge with scroll velocity) --- */
  float surge = 1.0 + sv * 0.75;
  float c1 = curtain(pw, 0.17, 0.15, 3.1, 0.26, 0.0, 1.0, sv) * surge;
  float c2 = curtain(pw, 0.03, 0.18, 2.3, 0.21, 2.1, 4.7, sv) * surge;
  float c3 = curtain(pw, -0.16, 0.11, 2.7, 0.17, 4.4, 9.3, sv) * surge;

  col += vec3(0.360, 0.170, 0.760) * c1 * 0.44;
  col += vec3(0.540, 0.400, 0.960) * c2 * 0.34;
  col += vec3(0.220, 0.090, 0.520) * c3 * 0.40;

  /* --- cursor light — a soft lens riding the wake --- */
  col += vec3(0.42, 0.30, 0.82) * reach * (0.05 + uMVel * 0.10);

  /* --- scroll glow — the field breathes brighter while you move --- */
  col += vec3(0.30, 0.22, 0.58) * sv * 0.10;

  /* --- cinematic vignette + fine grain --- */
  float vig = 1.0 - 0.34 * length(p * vec2(0.70, 1.05));
  col *= vig;
  col += (hash21(gl_FragCoord.xy + fract(t) * 7.0) - 0.5) * 0.020;

  col = pow(max(col, vec3(0.0)), vec3(0.94));
  gl_FragColor = vec4(col, 1.0);
}
`;

export function ScrollSilk() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      depth: false,
      stencil: false,
      antialias: false,
      powerPreference: "low-power",
    }) as WebGLRenderingContext | null;
    if (!gl) return; /* the CSS nebula fallback carries the atmosphere */

    let prog: WebGLProgram | null = null;
    let uRes: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uMouse: WebGLUniformLocation | null = null;
    let uMVel: WebGLUniformLocation | null = null;
    let uMDir: WebGLUniformLocation | null = null;
    let uSVel: WebGLUniformLocation | null = null;
    let uSDir: WebGLUniformLocation | null = null;
    let uSPos: WebGLUniformLocation | null = null;

    const compile = (type: number, src: string): WebGLShader | null => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn("ScrollSilk shader:", gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const setup = (): boolean => {
      const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
      if (!vs || !fs) return false;
      const p = gl.createProgram();
      if (!p) return false;
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
      prog = p;
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      uRes = gl.getUniformLocation(prog, "uRes");
      uTime = gl.getUniformLocation(prog, "uTime");
      uMouse = gl.getUniformLocation(prog, "uMouse");
      uMVel = gl.getUniformLocation(prog, "uMVel");
      uMDir = gl.getUniformLocation(prog, "uMDir");
      uSVel = gl.getUniformLocation(prog, "uScrollVel");
      uSDir = gl.getUniformLocation(prog, "uScrollDir");
      uSPos = gl.getUniformLocation(prog, "uScrollPos");
      return true;
    };

    if (!setup()) return;

    let W = 0;
    let H = 0;
    let scale = 1;
    let raf = 0;
    let t0 = 0;
    let last = 0;
    let running = false;

    /* cursor state, in CSS pixels of the viewport */
    const mouse = {
      tx: -1e4, ty: -1e4,   // target
      sx: -1e4, sy: -1e4,   // smoothed
      ptx: -1e4, pty: -1e4, // previous target (velocity source)
      vel: 0,               // smoothed speed 0..1
      dx: 0, dy: 1,         // smoothed direction (GL space, y up)
    };

    /* scroll state */
    const scroll = {
      lastY: -1,
      spos: 0,   // smoothed page progress 0..1
      svel: 0,   // smoothed |velocity| 0..~1.6
      sdir: 0,   // smoothed direction -1..1
    };

    const resize = () => {
      W = Math.max(320, window.innerWidth);
      H = Math.max(420, window.innerHeight);
      /* bound the buffer — the GPU upscale keeps it soft and cheap */
      scale = Math.min(1, Math.sqrt(340000 / (W * H)));
      const bw = Math.max(2, Math.round(W * scale));
      const bh = Math.max(2, Math.round(H * scale));
      canvas.width = bw;
      canvas.height = bh;
      gl.viewport(0, 0, bw, bh);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000) || 0.016;
      last = now;

      /* --- smoothed cursor follow --- */
      const kf = 1 - Math.exp(-dt * 9);
      if (mouse.tx > -9000) {
        if (mouse.sx < -9000) {
          mouse.sx = mouse.tx;
          mouse.sy = mouse.ty;
        }
        mouse.sx += (mouse.tx - mouse.sx) * kf;
        mouse.sy += (mouse.ty - mouse.sy) * kf;
      } else {
        const off = Math.min(1, kf * 4);
        mouse.sx += (-1e4 - mouse.sx) * off;
        mouse.sy += (-1e4 - mouse.sy) * off;
      }

      /* pointer velocity → push strength + direction */
      const inv = 1 / Math.max(dt, 1e-3);
      const vdx = (mouse.tx - mouse.ptx) * inv;
      const vdy = (mouse.ty - mouse.pty) * inv;
      mouse.ptx = mouse.tx;
      mouse.pty = mouse.ty;
      const spd = Math.hypot(vdx, vdy);
      const target = mouse.tx > -9000 ? Math.min(1, spd / 1500) : 0;
      const kv = target > mouse.vel ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 3.0);
      mouse.vel += (target - mouse.vel) * kv;
      if (spd > 30) {
        const n = 1 / spd;
        const kd = 1 - Math.exp(-dt * 9);
        mouse.dx += (vdx * n - mouse.dx) * kd;
        mouse.dy += (-vdy * n - mouse.dy) * kd; /* GL y points up */
        const nl = Math.hypot(mouse.dx, mouse.dy) || 1;
        mouse.dx /= nl;
        mouse.dy /= nl;
      }

      /* --- scroll: velocity pushes the silk, progress drifts the field --- */
      const y = window.scrollY;
      if (scroll.lastY < 0) scroll.lastY = y;
      const dyS = y - scroll.lastY;
      scroll.lastY = y;
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const targetPos = Math.min(1, Math.max(0, y / max));
      scroll.spos += (targetPos - scroll.spos) * (1 - Math.exp(-dt * 4.5));

      /* ~0.22 viewport per frame reads as a firm scroll */
      const instVel = Math.min(1.6, Math.abs(dyS) / (window.innerHeight * 0.22));
      const kUp = 1 - Math.exp(-dt * 13);
      const kDown = 1 - Math.exp(-dt * 3.4);
      scroll.svel += (instVel - scroll.svel) * (instVel > scroll.svel ? kUp : kDown);
      if (Math.abs(dyS) > 0.5) {
        const tdir = dyS > 0 ? 1 : -1;
        scroll.sdir += (tdir - scroll.sdir) * (1 - Math.exp(-dt * 9));
      } else {
        scroll.sdir += (0 - scroll.sdir) * (1 - Math.exp(-dt * 2.2));
      }

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (now - t0) / 1000);
      gl.uniform2f(uMouse, mouse.sx * scale, (H - mouse.sy) * scale);
      gl.uniform1f(uMVel, mouse.vel);
      gl.uniform2f(uMDir, mouse.dx, mouse.dy);
      gl.uniform1f(uSVel, scroll.svel);
      gl.uniform1f(uSDir, scroll.sdir);
      gl.uniform1f(uSPos, scroll.spos);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (!raf && !document.hidden) {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    const stop = () => {
      running = false;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const onVis = () => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener("visibilitychange", onVis);

    const onMove = (e: PointerEvent) => {
      mouse.tx = e.clientX;
      mouse.ty = e.clientY;
    };
    const onLeave = () => {
      mouse.tx = -1e4;
      mouse.ty = -1e4;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave, { passive: true });

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 140);
    };
    window.addEventListener("resize", onResize);

    const onLost = (e: Event) => {
      e.preventDefault();
      stop();
    };
    const onRestored = () => {
      if (setup()) {
        resize();
        start();
      }
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);

    resize();
    t0 = performance.now();
    last = t0;
    start();

    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      if (resizeTimer) clearTimeout(resizeTimer);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return (
    <div aria-hidden className="soty-silk pointer-events-none fixed inset-0 z-0">
      {/* static nebula — shows before/without WebGL, calm under reduced motion */}
      <div className="soty-silk-fallback absolute inset-0" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
