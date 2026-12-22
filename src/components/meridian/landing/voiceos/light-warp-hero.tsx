"use client";

import { useEffect, useRef } from "react";

/*
 * LightWarpHero — the HorizonX "Light Warp" shader
 * (horizonx.so/shaders/light-warp) ported 1:1 as the landing hero stage:
 * warm light streaks rushing through a bent hourglass, with chromatic
 * fringes, hot white cores and drifting stardust.
 *
 * Faithful to the shipped module:
 *  - same programs: strand quads + stardust points rendered additively
 *    into an offscreen scene, then a two-tier bloom chain (1/4 and 1/12
 *    downsample with separable blur) and a composite pass that adds
 *    chromatic dispersion and tone-maps the light
 *  - same geometry: seeded strand rings and streaks (10-segment quads)
 *    plus 48,320 stardust motes, all mulberry32-seeded by the variation
 *    seed exactly like the original
 *  - same defaults: warm #ff8a45, cool #63dcff, accent #a877ff,
 *    speed 0.5, zoom 0.9, waist 0.2, flare 1, twist 0.1, bend 0.3,
 *    tilt -6, strands 120, streak length 1, dispersion 0.6, glow 1.2,
 *    stardust 0.8, exposure 1.2, seed 7, phase 0
 *  - same budget: DPR capped at min(dpr, 1.5, sqrt(1.5MP / area));
 *    RGBA16F half-float scene when WebGL2 + EXT_color_buffer_float are
 *    available, RGBA8 fallback at 0.25 gain otherwise
 *  - same behaviour: pauses offscreen / on hidden tab / for
 *    prefers-reduced-motion (single static frame), recovers from
 *    WebGL context loss
 *
 * The canvas is transparent (premultiplied alpha): light accumulates on
 * black and the composite writes alpha = max(r, g, b), so the stage shows
 * the HorizonX preview backdrop #0f0f10 underneath. A bottom gradient
 * fades the stage into the white page.
 */

const STREAK_VS = `attribute vec4 strand;
attribute vec4 traits;
attribute vec2 corner;
uniform float streakLength;
varying vec2 vCorner;
varying float vEnergy, vKind, vWarmth;
uniform vec2 resolution;
uniform float time, scale, waist, flare, twist, bend, tilt;
vec3 place(float theta, float s, float jitter) {
float k = flare * 2.8;
float grow = sqrt(1.0 + k * k * s * s);
float phi = theta + twist * atan(k * s);
vec3 p = vec3(waist * grow * (1.0 + jitter) * cos(phi), s, waist * grow * (1.0 + jitter) * sin(phi));
p.y += bend * p.x * .9;
p = vec3(p.x, p.y * .98 + p.z * .2, p.z * .98 - p.y * .2);
float a = -tilt * .0174533;
p.xy = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
return p;
}
vec3 project(vec3 p) {
float f = 3.6 / (3.6 - p.z);
return vec3(p.xy * f * scale, f);
}
vec4 clip(vec2 xy) { return vec4(xy.x * resolution.y / resolution.x, xy.y, 0.0, 1.0); }

void main() {
float kind = strand.w, along = corner.x, s;
if (kind < .5) {
s = mix(1.9, -1.9, along);
} else {
float len = streakLength * mix(.18, .6, traits.y);
float head = 1.85 - fract(strand.z + time * mix(.045, .1, traits.x)) * (3.7 + len);
s = mix(head + len, head, along);
}
vec3 p = place(strand.x, s, strand.y);
vec3 a = project(p), b = project(place(strand.x, s - .02, strand.y));
vec2 dir = b.xy - a.xy;
dir = length(dir) > 1e-6 ? normalize(dir) : vec2(0.0, 1.0);
float pixel = 2.0 / resolution.y;
float width = (kind < .5 ? .0016 : mix(.007, .027, traits.w * traits.w) * mix(.25, 1.0, sqrt(sin(3.14159 * along)))) * a.z;
float drawn = max(width, pixel * .85);
gl_Position = clip(a.xy + vec2(-dir.y, dir.x) * corner.y * drawn * 3.0);
float facing = abs(sin(strand.x + twist * atan(flare * 2.8 * s)));
float shimmer = .45 + .55 * sin(s * mix(2.0, 7.0, traits.y) + traits.x * 6.2832 + time * mix(.3, 1.2, traits.w));
float bright = kind < .5 ? mix(.05, .32, traits.z) * shimmer * mix(.6, 1.0, facing)
: mix(.3, 2.6, traits.z * traits.z) * mix(.25, 1.0, facing);
vWarmth = kind < .5 ? .3 : mix(.35, 1.0, pow(fract(strand.z * 7.13 + traits.w * 3.1), 1.2));
if (kind > 1.5) bright *= .55;
float fade = smoothstep(1.9, 1.45, abs(s));
vEnergy = bright * width / drawn * fade * mix(.7, 1.0, step(0.0, p.z));
vCorner = vec2(along, corner.y * 3.0);
vKind = kind;
}
`;

const STREAK_FS = `precision highp float;
uniform vec3 warm, cool, accent;
uniform float dispersion, gain;
varying vec2 vCorner;
varying float vEnergy, vKind, vWarmth;
void main() {
float x = vCorner.y, along = vCorner.x;
float headOffset = (along - .72) * 7.0;
float shape = vKind < .5 ? 1.0
: pow(sin(3.14159 * along), 1.2) * (.6 + .8 * along) + exp(-headOffset * headOffset) * .5;
float d = dispersion * .8;
vec3 profile = vec3(exp(-(x - d) * (x - d) * 1.1), exp(-(x + d * .45) * (x + d * .45) * 1.1), exp(-(x + d) * (x + d) * 1.1));
profile += .1 * exp(-x * x * .3);
float ends = pow(1.0 - 4.0 * along * (1.0 - along), 2.0);
vec3 hot = mix(vec3(1.0, .93, .86), warm, clamp(vWarmth + (1.0 - vWarmth) * ends, 0.0, 1.0));
vec3 tint = vKind > 2.5 ? accent : vKind > 1.5 ? cool : hot;
gl_FragColor = vec4(tint * profile * shape * vEnergy * gain, 1.0);
}
`;

const DUST_VS = `attribute vec4 mote;
attribute vec4 traits;
uniform float sparkle, pixelRatio;
uniform vec3 warm;
varying vec3 vColour;
uniform vec2 resolution;
uniform float time, scale, waist, flare, twist, bend, tilt;
vec3 place(float theta, float s, float jitter) {
float k = flare * 2.8;
float grow = sqrt(1.0 + k * k * s * s);
float phi = theta + twist * atan(k * s);
vec3 p = vec3(waist * grow * (1.0 + jitter) * cos(phi), s, waist * grow * (1.0 + jitter) * sin(phi));
p.y += bend * p.x * .9;
p = vec3(p.x, p.y * .98 + p.z * .2, p.z * .98 - p.y * .2);
float a = -tilt * .0174533;
p.xy = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
return p;
}
vec3 project(vec3 p) {
float f = 3.6 / (3.6 - p.z);
return vec3(p.xy * f * scale, f);
}
vec4 clip(vec2 xy) { return vec4(xy.x * resolution.y / resolution.x, xy.y, 0.0, 1.0); }

void main() {
float twinkle = .55 + .45 * sin(time * mix(2.0, 7.0, traits.x) + traits.x * 40.0);
vec2 xy;
float size, bright;
if (mote.w > .5) {
xy = vec2(mote.x * resolution.x / resolution.y, mote.y);
size = mix(1.2, 3.0, pow(traits.y, 4.0));
bright = mix(.15, 2.2, pow(traits.z, 4.0)) * min(1.0, sparkle + .3);
} else {
float s = mod(mote.y - time * mix(.01, .05, traits.w) + 1.9, 3.8) - 1.9;
vec3 a = project(place(mote.x, s, mote.z));
xy = a.xy;
size = mix(1.0, 2.6, pow(traits.y, 5.0)) * a.z;
bright = sparkle * mix(.8, 5.0, pow(traits.z, 3.0)) * smoothstep(1.9, 1.4, abs(s));
}
gl_Position = clip(xy);
gl_PointSize = size * pixelRatio;
vColour = mix(vec3(.95, .95, .97), warm, .12) * bright * twinkle;
}
`;

const DUST_FS = `precision highp float;
uniform float gain;
varying vec3 vColour;
void main() {
vec2 d = gl_PointCoord - .5;
gl_FragColor = vec4(vColour * exp(-dot(d, d) * 14.0) * gain, 1.0);
}
`;

const QUAD_VS = `attribute vec2 position;
varying vec2 uv;
void main() { uv = position * .5 + .5; gl_Position = vec4(position, 0.0, 1.0); }
`;

const DOWN_FS = `precision highp float;
uniform sampler2D source;
uniform vec2 texel;
varying vec2 uv;
void main() {
gl_FragColor = .25 * (texture2D(source, uv + texel * vec2(-1.0, -1.0)) + texture2D(source, uv + texel * vec2(1.0, -1.0))
+ texture2D(source, uv + texel * vec2(-1.0, 1.0)) + texture2D(source, uv + texel * vec2(1.0, 1.0)));
}
`;

const BLUR_FS = `precision highp float;
uniform sampler2D source;
uniform vec2 texel;
varying vec2 uv;
void main() {
vec4 sum = texture2D(source, uv) * .2;
float weights[4];
weights[0] = .18; weights[1] = .13; weights[2] = .08; weights[3] = .04;
for (int i = 0; i < 4; i++) {
vec2 offset = texel * (float(i) * 1.5 + 1.2);
sum += (texture2D(source, uv + offset) + texture2D(source, uv - offset)) * weights[i];
}
gl_FragColor = sum / 1.06;
}
`;

const COMPOSITE_FS = `precision highp float;
uniform sampler2D scene, near, far;
uniform float dispersion, glow, intensity, gain;
varying vec2 uv;
void main() {
vec2 offset = (uv - .5) * dispersion * .012;
vec3 light = texture2D(scene, uv).rgb;
vec3 haze = vec3(texture2D(near, uv - offset).r, texture2D(near, uv).g, texture2D(near, uv + offset).b);
vec3 bloom = haze * .5 + texture2D(far, uv).rgb * .35;
light += mix(vec3(dot(bloom, vec3(.3, .5, .2))), bloom, .75) * glow;
vec3 colour = 1.0 - exp(-light / gain * intensity);
gl_FragColor = vec4(colour, max(colour.r, max(colour.g, colour.b)));
}
`;

/* Shipped defaults for the Light Warp shader. */
const WARM = "#ff8a45";
const COOL = "#63dcff";
const ACCENT = "#a877ff";
const SPEED = 0.5;
const SCALE = 0.9;
const WAIST = 0.2;
const FLARE = 1;
const TWIST = 0.1;
const BEND = 0.3;
const TILT = -6;
const DENSITY = 120;
const STREAK_LENGTH = 1;
const DISPERSION = 0.6;
const GLOW = 1.2;
const SPARKLE = 0.8;
const INTENSITY = 1.2;
const SEED = 7;
const PHASE = 0;

/* Stardust layout of the original module. */
const DUST_COUNT = 48320; // 0xbcc0
const DUST_SCREEN = 48000; // 0xbb80 — motes from here on are screen-space
const DUST_FLOATS = 386560; // 0x5e600

/* Stage backdrop used by the HorizonX preview for this shader. */
const STAGE_BG = "#0f0f10";

function rgbOf(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
}

/* mulberry32, seeded exactly like the original (round(seed) * golden
 * constants, then the standard 32-bit avalanche). */
function makeRand(seed: number): () => number {
  let q = ((Math.round(seed) * 0x9e3779b1 + 0x3c6ef35f) >>> 0) | 0;
  return () => {
    q = (q + 0x6d2b79f5) | 0;
    let w = Math.imul(q ^ (q >>> 15), 1 | q);
    w = (w + Math.imul(w ^ (w >>> 7), 61 | w)) ^ w;
    return ((w ^ (w >>> 14)) >>> 0) / 4294967296;
  };
}

/*
 * Strand buffer — every strand is a list of 10-float vertices
 * (strand.x, strand.y, traits.x, kind, traits.y..w, corner.x, corner.y).
 * Per density unit: 3 shared ribbon rings (kind 0) and 2-3 light
 * streaks (kind 1 hot, 2 cool, 3 accent), each expanded into a
 * 10-segment quad strip (two triangles per segment).
 */
function buildStrands(density: number, seed: number): Float32Array {
  const rand = makeRand(seed + 1);
  const out: number[] = [];
  for (let z = 0; z < density; z++) {
    const theta = ((z + rand() * 0.9) / density) * Math.PI * 2;
    const s = (rand() - 0.5) * 0.14;
    const parts: number[][] = [];
    for (let e = 0; e < 3; e++) {
      parts.push([
        theta + (rand() - 0.5) * ((Math.PI * 2) / density),
        s + (rand() - 0.5) * 0.04,
        0,
        rand(),
        rand(),
        rand(),
        rand(),
        rand(),
      ]);
    }
    const streaks = rand() < 0.3 ? 3 : 2;
    for (let f = 0; f < streaks; f++) {
      const g = rand();
      parts.push([
        theta,
        s,
        g > 0.93 ? 3 : g > 0.86 ? 2 : 1,
        (f + rand() * 0.85) / streaks,
        rand(),
        rand(),
        rand(),
        rand(),
      ]);
    }
    for (const [t0, t1, t2, t3, t4, t5, t6, t7] of parts) {
      for (let p = 0; p < 10; p++) {
        const q = p / 10;
        const r = (p + 1) / 10;
        for (const [cx, cy] of [
          [q, -1],
          [q, 1],
          [r, -1],
          [r, -1],
          [q, 1],
          [r, 1],
        ]) {
          out.push(t0, t1, t3, t2, t4, t5, t6, t7, cx, cy);
        }
      }
    }
  }
  return new Float32Array(out);
}

/*
 * Stardust buffer — 48,320 points, 8 floats each (mote.x/y/z/w,
 * traits.x..w). The last 320 motes are screen-space twinkles; the rest
 * orbit inside the hourglass volume.
 */
function buildDust(seed: number): Float32Array {
  const rand = makeRand(seed + 101);
  const data = new Float32Array(DUST_FLOATS);
  for (let x = 0; x < DUST_COUNT; x++) {
    const screen = x >= DUST_SCREEN;
    const a = rand() - 0.5;
    data.set(
      [
        screen ? rand() * 2 - 1 : rand() * Math.PI * 2,
        screen ? rand() * 2 - 1 : rand() * 3.8 - 1.9,
        screen ? 0 : a * Math.abs(a) * 0.8,
        screen ? 1 : 0,
        rand(),
        rand(),
        rand(),
        rand(),
      ],
      x * 8,
    );
  }
  return data;
}

type Program = {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
};

type Target = {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
  width: number;
  height: number;
};

type Format = { internal: number; type: number; gain: number };

export default function LightWarpHero() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const host = canvas.parentElement;
    if (!host) return;

    let gl: WebGLRenderingContext | null = null;
    let isGL2 = false;
    let format: Format | null = null;
    const programs: Record<string, Program> = {};
    const buffers: Record<string, WebGLBuffer> = {};
    const targets: Record<string, Target> = {};
    const shaders: WebGLShader[] = [];
    let strandVerts = 0;
    let builtKey = "";
    let raf = 0;
    let last = 0;
    let time = 0;
    let inView = true;
    let disposed = false;
    let lost = false;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const releaseTargets = () => {
      if (!gl) return;
      for (const t of Object.values(targets)) {
        gl.deleteFramebuffer(t.framebuffer);
        gl.deleteTexture(t.texture);
      }
      for (const k of Object.keys(targets)) delete targets[k];
    };

    const releaseAll = () => {
      if (!gl) return;
      releaseTargets();
      for (const s of shaders) gl.deleteShader(s);
      for (const b of Object.values(buffers)) gl.deleteBuffer(b);
      for (const p of Object.values(programs)) gl.deleteProgram(p.program);
      for (const k of Object.keys(shaders as unknown as Record<string, unknown>))
        delete (shaders as unknown as Record<string, unknown>)[k];
      shaders.length = 0;
      for (const k of Object.keys(buffers)) delete buffers[k];
      for (const k of Object.keys(programs)) delete programs[k];
    };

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

    const link = (
      vs: string,
      fs: string,
      attribs: string[],
      uniformNames: string[],
    ): Program => {
      const program = gl!.createProgram()!;
      gl!.attachShader(program, compile(gl!.VERTEX_SHADER, vs));
      gl!.attachShader(program, compile(gl!.FRAGMENT_SHADER, fs));
      attribs.forEach((name, index) =>
        gl!.bindAttribLocation(program, index, name),
      );
      gl!.linkProgram(program);
      if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) {
        throw new Error("The shader could not be initialized.");
      }
      const uniforms: Record<string, WebGLUniformLocation | null> = {};
      for (const name of uniformNames) {
        uniforms[name] = gl!.getUniformLocation(program, name);
      }
      return { program, uniforms };
    };

    const init = () => {
      const attrs: WebGLContextAttributes = {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        powerPreference: "low-power",
      };
      gl =
        (canvas.getContext("webgl2", attrs) as WebGL2RenderingContext | null) ??
        (canvas.getContext("webgl", attrs) as WebGLRenderingContext | null);
      if (!gl) throw new Error("WebGL is unavailable in this browser.");
      isGL2 =
        typeof WebGL2RenderingContext !== "undefined" &&
        gl instanceof WebGL2RenderingContext &&
        !!gl.getExtension("EXT_color_buffer_float");
      format = isGL2
        ? { internal: 0x881a /* RGBA16F */, type: 0x140b /* HALF_FLOAT */, gain: 1 }
        : { internal: 0x1908 /* RGBA */, type: 0x1401 /* UNSIGNED_BYTE */, gain: 0.25 };

      const common = [
        "resolution",
        "time",
        "scale",
        "waist",
        "flare",
        "twist",
        "bend",
        "tilt",
      ];
      programs.streak = link(
        STREAK_VS,
        STREAK_FS,
        ["strand", "traits", "corner"],
        [...common, "streakLength", "warm", "cool", "accent", "dispersion", "gain"],
      );
      programs.dust = link(
        DUST_VS,
        DUST_FS,
        ["mote", "traits"],
        [...common, "sparkle", "pixelRatio", "warm", "gain"],
      );
      programs.down = link(QUAD_VS, DOWN_FS, ["position"], ["source", "texel"]);
      programs.blur = link(QUAD_VS, BLUR_FS, ["position"], ["source", "texel"]);
      programs.composite = link(
        QUAD_VS,
        COMPOSITE_FS,
        ["position"],
        ["scene", "near", "far", "dispersion", "glow", "intensity", "gain"],
      );

      buffers.quad = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.quad);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW,
      );
      buffers.strands = gl.createBuffer()!;
      buffers.dust = gl.createBuffer()!;
    };

    /* Rebuild geometry when the density:seed pair changes. */
    const rebuild = () => {
      if (!gl) return;
      const key = `${DENSITY}:${SEED}`;
      if (key === builtKey) return;
      const strands = buildStrands(DENSITY, SEED);
      strandVerts = strands.length / 10;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.strands);
      gl.bufferData(gl.ARRAY_BUFFER, strands, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.dust);
      gl.bufferData(gl.ARRAY_BUFFER, buildDust(SEED), gl.STATIC_DRAW);
      builtKey = key;
    };

    const ensureTarget = (name: string, width: number, height: number): Target => {
      const existing = targets[name];
      if (existing && existing.width === width && existing.height === height)
        return existing;
      if (existing) {
        gl!.deleteFramebuffer(existing.framebuffer);
        gl!.deleteTexture(existing.texture);
      }
      const texture = gl!.createTexture()!;
      gl!.bindTexture(gl!.TEXTURE_2D, texture);
      gl!.texImage2D(
        gl!.TEXTURE_2D,
        0,
        format!.internal,
        width,
        height,
        0,
        gl!.RGBA,
        format!.type,
        null,
      );
      for (const [param, value] of [
        [gl!.TEXTURE_MIN_FILTER, gl!.LINEAR],
        [gl!.TEXTURE_MAG_FILTER, gl!.LINEAR],
        [gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE],
        [gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE],
      ] as const) {
        gl!.texParameteri(gl!.TEXTURE_2D, param, value);
      }
      const framebuffer = gl!.createFramebuffer()!;
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, framebuffer);
      gl!.framebufferTexture2D(
        gl!.FRAMEBUFFER,
        gl!.COLOR_ATTACHMENT0,
        gl!.TEXTURE_2D,
        texture,
        0,
      );
      if (gl!.checkFramebufferStatus(gl!.FRAMEBUFFER) !== gl!.FRAMEBUFFER_COMPLETE) {
        gl!.deleteFramebuffer(framebuffer);
        gl!.deleteTexture(texture);
        if (format!.type === 0x1401 /* UNSIGNED_BYTE */) {
          throw new Error("The shader could not be initialized.");
        }
        /* Half-float targets unsupported: fall back to RGBA8 at 0.25 gain. */
        format = {
          internal: 0x1908 /* RGBA */,
          type: 0x1401 /* UNSIGNED_BYTE */,
          gain: 0.25,
        };
        releaseTargets();
        return ensureTarget(name, width, height);
      }
      const target = { texture, framebuffer, width, height };
      targets[name] = target;
      return target;
    };

    /* Attribute setup: locations are bound 0..n-1 by link(); anything past
     * the enabled count is switched off (up to the 3 locations in use). */
    const bindAttribs = (buffer: WebGLBuffer, sizes: number[]) => {
      gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
      const stride = sizes.reduce((a, b) => a + b, 0) * 4;
      let offset = 0;
      for (let i = 0; i < 3; i++) {
        if (i < sizes.length) {
          gl!.enableVertexAttribArray(i);
          gl!.vertexAttribPointer(i, sizes[i], gl!.FLOAT, false, stride, offset);
          offset += sizes[i] * 4;
        } else {
          gl!.disableVertexAttribArray(i);
        }
      }
    };

    /* Shape values keyed by the lowercase loop names (an uppercase-keyed
     * lookup here indexes undefined and turns every shape uniform into
     * NaN, collapsing the whole geometry). */
    const shapeValues: Record<
      "scale" | "waist" | "flare" | "twist" | "bend" | "tilt",
      number
    > = {
      scale: SCALE,
      waist: WAIST,
      flare: FLARE,
      twist: TWIST,
      bend: BEND,
      tilt: TILT,
    };

    const setCommon = (
      program: Program,
      width: number,
      height: number,
    ) => {
      gl!.uniform2f(program.uniforms.resolution, width, height);
      gl!.uniform1f(program.uniforms.time, time + PHASE);
      for (const name of ["scale", "waist", "flare", "twist", "bend", "tilt"]) {
        gl!.uniform1f(program.uniforms[name], shapeValues[name]);
      }
      gl!.uniform1f(program.uniforms.gain, format!.gain);
      if (program.uniforms.warm) {
        gl!.uniform3fv(program.uniforms.warm, rgbOf(WARM));
      }
    };

    /* Fullscreen pass: render a program into a target (or the canvas). */
    const pass = (
      program: Program,
      target: Target | null,
      inputs: Array<[string, Target]>,
      setup?: (uniforms: Record<string, WebGLUniformLocation | null>) => void,
    ) => {
      gl!.useProgram(program.program);
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, target ? target.framebuffer : null);
      gl!.viewport(0, 0, target ? target.width : canvas.width, target ? target.height : canvas.height);
      inputs.forEach(([name, source], index) => {
        gl!.activeTexture(gl!.TEXTURE0 + index);
        gl!.bindTexture(gl!.TEXTURE_2D, source.texture);
        gl!.uniform1i(program.uniforms[name], index);
      });
      setup?.(program.uniforms);
      bindAttribs(buffers.quad, [2]);
      gl!.drawArrays(gl!.TRIANGLES, 0, 6);
    };

    const draw = () => {
      if (!gl || !format || disposed || lost || !programs.composite) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(
        window.devicePixelRatio || 1,
        1.5,
        Math.sqrt(1500000 / Math.max(1, rect.width * rect.height)),
      );
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      rebuild();
      const scene = ensureTarget("scene", width, height);
      const nearA = ensureTarget("nearA", Math.ceil(width / 4), Math.ceil(height / 4));
      const nearB = ensureTarget("nearB", nearA.width, nearA.height);
      const farA = ensureTarget("farA", Math.ceil(width / 12), Math.ceil(height / 12));
      const farB = ensureTarget("farB", farA.width, farA.height);

      /* scene: additive light accumulation on transparent black */
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.framebuffer);
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);

      const streak = programs.streak;
      gl.useProgram(streak.program);
      setCommon(streak, width, height);
      gl.uniform1f(streak.uniforms.streakLength, STREAK_LENGTH);
      gl.uniform1f(streak.uniforms.dispersion, DISPERSION);
      gl.uniform3fv(streak.uniforms.cool, rgbOf(COOL));
      gl.uniform3fv(streak.uniforms.accent, rgbOf(ACCENT));
      bindAttribs(buffers.strands, [4, 4, 2]);
      gl.drawArrays(gl.TRIANGLES, 0, strandVerts);

      const dust = programs.dust;
      gl.useProgram(dust.program);
      setCommon(dust, width, height);
      gl.uniform1f(dust.uniforms.sparkle, SPARKLE);
      gl.uniform1f(dust.uniforms.pixelRatio, width / Math.max(1, rect.width));
      bindAttribs(buffers.dust, [4, 4]);
      gl.drawArrays(gl.POINTS, 0, DUST_COUNT);
      gl.disable(gl.BLEND);

      /* bloom: near tier at 1/4, far tier at 1/12, separable blur */
      const texelOf = (t: Target) => (uniforms: Record<string, WebGLUniformLocation | null>) =>
        gl!.uniform2f(uniforms.texel, 1 / t.width, 1 / t.height);
      pass(programs.down, nearA, [["source", scene]], texelOf(scene));
      pass(programs.blur, nearB, [["source", nearA]], (u) =>
        gl!.uniform2f(u.texel, 1 / nearA.width, 0),
      );
      pass(programs.blur, nearA, [["source", nearB]], (u) =>
        gl!.uniform2f(u.texel, 0, 1 / nearA.height),
      );
      pass(programs.down, farA, [["source", nearA]], texelOf(nearA));
      pass(programs.blur, farB, [["source", farA]], (u) =>
        gl!.uniform2f(u.texel, 1 / farA.width, 0),
      );
      pass(programs.blur, farA, [["source", farB]], (u) =>
        gl!.uniform2f(u.texel, 0, 1 / farA.height),
      );
      pass(
        programs.composite,
        null,
        [
          ["scene", scene],
          ["near", nearA],
          ["far", farA],
        ],
        (u) => {
          /* Lowercase-keyed lookup — see shapeValues above; indexing the
           * uppercase shorthand by these names yields undefined (NaN). */
          const postValues: Record<"dispersion" | "glow" | "intensity", number> = {
            dispersion: DISPERSION,
            glow: GLOW,
            intensity: INTENSITY,
          };
          for (const name of ["dispersion", "glow", "intensity"]) {
            gl!.uniform1f(u[name], postValues[name]);
          }
          gl!.uniform1f(u.gain, format!.gain);
        },
      );
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      time += dt * SPEED;
      last = now;
      draw();
      schedule();
    };

    const schedule = () => {
      if (
        !raf &&
        !disposed &&
        !lost &&
        programs.composite &&
        inView &&
        !document.hidden &&
        SPEED > 0 &&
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
      for (const k of Object.keys(programs)) delete programs[k];
      for (const k of Object.keys(buffers)) delete buffers[k];
      for (const k of Object.keys(targets)) delete targets[k];
      builtKey = "";
      try {
        init();
        kick();
      } catch {
        releaseAll();
      }
    };

    let ok = false;
    try {
      init();
      ok = true;
    } catch (error) {
      console.warn("LightWarpHero:", (error as Error).message);
      ok = false;
    }
    if (ok) {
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
        releaseAll();
      };
    }
    releaseAll();
    return () => {
      disposed = true;
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-[940px] overflow-hidden bg-[#0f0f10]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      {/* legibility scrim: quiets the brightest streaks directly behind the
          hero copy so the white, blue and grey text keeps its contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 46% at 50% 34%, rgba(10,10,11,0.9) 0%, rgba(10,10,11,0.8) 38%, rgba(10,10,11,0.44) 68%, rgba(10,10,11,0) 88%)",
        }}
      />
      {/* stage fade: light-warp near-black dissolves into the white page */}
      <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-b from-transparent to-white" />
    </div>
  );
}
