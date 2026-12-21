"use client";

import { useEffect, useRef } from "react";

/*
 * SilverStreamHero — the HorizonX "Silver Stream" shader
 * (horizonx.so/shaders/silver-stream) ported 1:1 as the landing hero
 * stage: silver particle ribbons flowing over a deep green-black field.
 *
 * Faithful to the shipped module:
 *  - same WebGL1 program (vertex ribbon-surface + fragment head/tail trails)
 *  - same particle geometry: 4 ribbon layers with the exact per-layer
 *    segment/ribbon counts, seeded jitter and quad expansion
 *  - same defaults: bg #182322, silver #dce7e7, flow speed 0.35,
 *    density 102, point size 2.4, trails 1, bend 1, spread 1,
 *    exposure 1.1, zoom 1, phase 0
 *  - same budget: DPR capped at min(dpr, 1.5, sqrt(2.4MP / area))
 *  - same behaviour: pauses offscreen / on hidden tab / for
 *    prefers-reduced-motion (single static frame), recovers from
 *    WebGL context loss
 *
 * The canvas paints its own opaque background; the CSS bg-[#182322]
 * underneath is only the no-WebGL fallback so hero text stays readable.
 * A bottom gradient fades the stage into the white page.
 */

const VERTEX_SRC = `precision highp float;
attribute vec3 particle;
attribute vec2 corner;
uniform vec2 resolution;
uniform float time, phase, pointSize, trails, bend, spread, scale, exposure;
varying vec2 local;
varying float light, extent;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float bell(float x) { return exp(-x*x); }
vec2 surface(float u, float v, float layer) {
vec2 p;
if (layer < 0.5) {
float theta = -1.35 + 2.6*u;
float r = 0.33 + 1.55*v;
float twist = 0.12*sin(r*3.1)*bend;
theta += twist + 0.035*sin(u*8.0+r*2.3)*bend;
p = vec2(0.28 + r*sin(theta)*spread, 0.255 + r*cos(theta)*0.50);
p.x += 0.13*bell((r-0.47)*3.8);
p.y += (0.020*sin(u*9.0+r*3.8) - 0.015*cos(u*5.0+r*2.2))*bend;
p.x += 0.008*sin(u*17.0+r*9.0)*bell((r-0.7)*3.0)*bend;
} else if (layer < 1.5) {
float t = v;
vec2 a = vec2(0.28+u*0.80,-0.16);
vec2 b = vec2(0.67+u*0.32,0.09);
vec2 c = vec2(-0.55+u*2.2,0.14-u*0.015+0.24*pow(u,4.0));
p = (1.0-t)*(1.0-t)*a + 2.0*t*(1.0-t)*b+t*t*c;
p.x = 0.76+(p.x-0.76)*spread;
p.x += 0.008*sin(u*54.0+t*11.0)*bend;
p.y += 0.006*sin(u*42.0+t*15.0)*bend;
} else if (layer < 2.5) {
float x = -0.25+v*1.65;
p = vec2(x, 0.125 + x*0.18 + x*x*0.015 + (u-0.5)*0.045*spread);
p.y += 0.005*sin(x*5.0+u*2.0)*bend;
p.x += 0.10*sin(u*3.14159)*sin(v*2.0);
} else {
p = vec2(-0.16+u*0.34 + 0.05*sin(v*5.0+u*2.0), -0.1+v*0.25);
}
float t = (time+phase)*0.24;
p += vec2(sin(t+v*5.0+u*3.0)-sin(v*5.0+u*3.0),
cos(t*0.7+u*4.0)-cos(u*4.0))*0.012*bend;
return p;
}
void main() {
float u = particle.x, v = particle.y, layer = particle.z;
float seed = hash(vec2(u*83.0+layer*43.0,v*139.0));
float flow = mod(v + time*0.015,1.0);
vec2 p = surface(u,flow,layer);
float lengthFactor;
if (layer < 0.5) {
lengthFactor = (smoothstep(0.56,0.74,u)*0.016
+ smoothstep(0.56,0.86,p.y)*0.027)*(0.45+seed*0.8);
} else if (layer < 1.5) {
lengthFactor = 0.065*(0.08+seed);
} else if (layer < 2.5) {
lengthFactor = 0.042*(0.05+seed);
} else lengthFactor = 0.0001;
lengthFactor *= seed > 0.16 ? 0.25+0.75*seed : 0.005;
float dt = max(0.00008,lengthFactor*trails);
vec2 tail = surface(u,flow-dt,layer);
float aspect = resolution.x/max(resolution.y,1.0);
vec2 fit = vec2(max(1.0,0.5/aspect),max(1.0,aspect/0.5));
vec2 head = (p-0.5)*vec2(2.0,-2.0)*fit*scale;
vec2 end = (tail-0.5)*vec2(2.0,-2.0)*fit*scale;
vec2 metric = resolution*0.5;
vec2 d = (head-end)*metric;
float len = length(d);
vec2 tangent = d/max(len,0.0001);
vec2 normal = vec2(-tangent.y,tangent.x);
float radius = pointSize*(0.6+seed*0.65)*resolution.y/2048.0;
radius = max(0.55,radius);
vec2 midpoint = (head+end)*0.5;
vec2 offset = (tangent*corner.x*(len*0.5+radius) + normal*corner.y*radius*1.6)/metric;
gl_Position = vec4(midpoint+offset,0.0,1.0);
local = vec2(corner.x*(len*0.5+radius)/radius,corner.y*1.6);
extent = len*0.5/radius;
light = (0.42+0.58*seed)*exposure;
float cavity = bell((p.x-0.25)*5.0)*bell((p.y-0.355)*14.0);
light *= 1.0-0.85*cavity;
if (layer < 0.5) light *= mix(0.27,1.0,max(smoothstep(0.42,0.65,p.y),smoothstep(0.59,0.78,p.x)));
if (layer > 0.5 && layer < 1.5) light *= 1.42;
if (layer > 1.5 && layer < 2.5) light *= 0.74;
light *= 0.55+0.45*hash(vec2(floor(u*72.0)+layer*18.0,5.0));
light *= 0.60+0.40*sin(u*24.0+flow*13.0+layer)*sin(u*24.0+flow*13.0+layer);
}`;

const FRAGMENT_SRC = `precision highp float;
uniform vec3 foreground;
float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
varying vec2 local;
varying float light, extent;
void main() {
vec2 q=vec2(max(abs(local.x)-extent,0.0),local.y);
float shape=1.0-smoothstep(0.55,1.2,length(q));
float tail= mix(0.14,1.0,clamp((local.x+extent+1.0)/(2.0*extent+2.0),0.0,1.0));
float core=exp(-local.y*local.y*4.0);
float head = 1.0-smoothstep(0.35,1.25,length(local-vec2(extent,0.0)));
float alpha=light*(shape*tail*0.85 + head*0.85)*(0.75+0.25*core);
alpha *= 0.58+0.42*hash(floor(gl_FragCoord.xy));
gl_FragColor=vec4(foreground,alpha);
}`;

/* Shipped defaults for the Silver Stream shader. */
const BACKGROUND = "#182322";
const FOREGROUND = "#dce7e7";
const SPEED = 0.35;
const DENSITY = 102;
const POINT_SIZE = 2.4;
const TRAILS = 1;
const BEND = 1;
const SPREAD = 1;
const EXPOSURE = 1.1;
const SCALE = 1;
const PHASE = 0;

function rgbOf(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
}

/*
 * Particle buffer — quad (two triangles) per ribbon segment, expanded in
 * the vertex shader along the trail tangent + normal. Four layers with
 * the exact per-layer counts of the original:
 *   layer 0  upper fan      ribbons 1.2d  segments d
 *   layer 1  crossing band  ribbons 0.45d segments 1.3d
 *   layer 2  cavity band    ribbons 0.45d segments 0.35d
 *   layer 3  lower streaks  ribbons 0.45d segments 0.25d
 * Each vertex: (u along ribbon, ribbon index, layer, corner x, corner y).
 */
function buildParticles(density: number): { data: Float32Array; count: number } {
  const d = Math.round(density);
  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  const out: number[] = [];
  for (let layer = 0; layer < 4; layer++) {
    const segments =
      layer === 2
        ? Math.round(d * 0.35)
        : layer === 3
          ? Math.round(d * 0.25)
          : layer === 1
            ? Math.round(d * 1.3)
            : d;
    const ribbons = Math.round(layer === 0 ? d * 1.2 : d * 0.45);
    for (let ribbon = 0; ribbon < ribbons; ribbon++) {
      for (let seg = 0; seg < segments; seg++) {
        const jx = Math.sin(seg * 123.7 + ribbon * 327.1 + layer * 8.1) * 0.18;
        const jy = Math.sin(seg * 73.1 + ribbon * 171.3 + layer * 42) * 0.18;
        for (const [cx, cy] of corners) {
          out.push(
            (seg + 0.5 + jx) / segments,
            (ribbon + 0.5 + jy) / ribbons,
            layer,
            cx,
            cy,
          );
        }
      }
    }
  }
  return { data: new Float32Array(out), count: out.length / 5 };
}

export default function SilverStreamHero() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;

    let gl: WebGLRenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    const shaders: WebGLShader[] = [];
    const uniforms: Record<string, WebGLUniformLocation | null> = {};
    let vertexCount = 0;
    let builtDensity = 0;
    let raf = 0;
    let last = 0;
    let time = 0;
    let inView = true;
    let disposed = false;
    let lost = false;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const release = () => {
      if (!gl) return;
      for (const s of shaders) gl.deleteShader(s);
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
      shaders.length = 0;
      program = null;
      buffer = null;
    };

    const init = () => {
      gl =
        (canvas.getContext("webgl", {
          alpha: false,
          antialias: false,
          powerPreference: "low-power",
        }) as WebGLRenderingContext | null) ??
        (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
      if (!gl) return false;

      const compile = (type: number, src: string) => {
        const shader = gl!.createShader(type)!;
        shaders.push(shader);
        gl!.shaderSource(shader, src);
        gl!.compileShader(shader);
        if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) {
          throw new Error("The shader could not be compiled.");
        }
        return shader;
      };

      program = gl.createProgram()!;
      gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX_SRC));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT_SRC));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error("The shader could not be initialized.");
      }
      gl.useProgram(program);

      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      const particle = gl.getAttribLocation(program, "particle");
      gl.enableVertexAttribArray(particle);
      gl.vertexAttribPointer(particle, 3, gl.FLOAT, false, 20, 0);
      const corner = gl.getAttribLocation(program, "corner");
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 20, 12);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      for (const name of [
        "resolution",
        "time",
        "phase",
        "pointSize",
        "trails",
        "bend",
        "spread",
        "scale",
        "exposure",
        "foreground",
      ]) {
        uniforms[name] = gl.getUniformLocation(program, name);
      }
      return true;
    };

    const rebuild = () => {
      if (!gl || !buffer) return;
      const { data, count } = buildParticles(DENSITY);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      vertexCount = count;
      builtDensity = DENSITY;
    };

    const draw = () => {
      if (!gl || !program || disposed || lost) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr =
        (window.devicePixelRatio || 1) <= 0
          ? 1
          : Math.min(
              window.devicePixelRatio || 1,
              1.5,
              Math.sqrt(2400000 / Math.max(1, rect.width * rect.height)),
            );
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      if (builtDensity !== DENSITY) rebuild();
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      gl.clearColor(...rgbOf(BACKGROUND), 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uniforms.resolution, width, height);
      gl.uniform1f(uniforms.time, time);
      gl.uniform1f(uniforms.phase, PHASE);
      gl.uniform1f(uniforms.pointSize, POINT_SIZE);
      gl.uniform1f(uniforms.trails, TRAILS);
      gl.uniform1f(uniforms.bend, BEND);
      gl.uniform1f(uniforms.spread, SPREAD);
      gl.uniform1f(uniforms.scale, SCALE);
      gl.uniform1f(uniforms.exposure, EXPOSURE);
      gl.uniform3fv(uniforms.foreground, rgbOf(FOREGROUND));
      gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      time += dt * SPEED;
      draw();
      schedule();
    };

    const schedule = () => {
      if (
        !raf &&
        !disposed &&
        !lost &&
        inView &&
        !document.hidden &&
        !motion.matches
      ) {
        raf = requestAnimationFrame(frame);
      }
    };

    const kick = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      draw();
      schedule();
    };

    const onLost = (event: Event) => {
      event.preventDefault();
      lost = true;
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const onRestored = () => {
      lost = false;
      shaders.length = 0;
      program = null;
      buffer = null;
      try {
        if (init()) kick();
        else release();
      } catch {
        release();
      }
    };

    let ok = false;
    try {
      ok = init();
    } catch {
      ok = false;
    }
    if (ok) {
      rebuild();
      const resizeObserver = new ResizeObserver(kick);
      resizeObserver.observe(canvas);
      const intersection = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        kick();
      });
      intersection.observe(canvas);
      const onVisibility = () => kick();
      document.addEventListener("visibilitychange", onVisibility);
      motion.addEventListener("change", kick);
      canvas.addEventListener("webglcontextlost", onLost);
      canvas.addEventListener("webglcontextrestored", onRestored);
      kick();
      return () => {
        disposed = true;
        cancelAnimationFrame(raf);
        raf = 0;
        resizeObserver.disconnect();
        intersection.disconnect();
        document.removeEventListener("visibilitychange", onVisibility);
        motion.removeEventListener("change", kick);
        canvas.removeEventListener("webglcontextlost", onLost);
        canvas.removeEventListener("webglcontextrestored", onRestored);
        release();
      };
    }
    release();
    return () => {
      disposed = true;
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-[940px] overflow-hidden bg-[#182322]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      {/* stage fade: silver-stream green-black dissolves into the white page */}
      <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-b from-transparent to-white" />
    </div>
  );
}
