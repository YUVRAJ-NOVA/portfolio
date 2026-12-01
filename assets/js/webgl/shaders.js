// GLSL for the latent field. Colour is always data: settled points are near-white,
// and "heat" (diffusion noise level or cursor perturbation) is mapped through magma.

export const MAGMA_GLSL = /* glsl */ `
vec3 magma(float t) {
  t = clamp(t, 0.0, 1.0);
  const vec3 c0 = vec3(-0.002136485053939582, -0.000749655052795221, -0.005386127855323933);
  const vec3 c1 = vec3(0.2516605407371642, 0.6775232436837668, 2.494026599312351);
  const vec3 c2 = vec3(8.353717279216625, -3.577719514958484, 0.3144679030132573);
  const vec3 c3 = vec3(-27.66873308576866, 14.26473078096533, -13.64921318813922);
  const vec3 c4 = vec3(52.17613981234068, -27.94360607168351, 12.94416944238394);
  const vec3 c5 = vec3(-50.76852536473588, 29.04658282127291, 4.23415299384598);
  const vec3 c6 = vec3(18.65570506591883, -11.48977351997711, -5.601961508734096);
  return c0 + t * (c1 + t * (c2 + t * (c3 + t * (c4 + t * (c5 + t * c6)))));
}
`;

export const VERT = /* glsl */ `#version 300 es
layout(location = 0) in vec3 aName;
layout(location = 1) in vec3 aCloud;
layout(location = 2) in vec3 aSurf;
layout(location = 3) in vec3 aRing;
layout(location = 4) in vec3 aNoise;
layout(location = 5) in vec2 aSeed;   // x: random 0..1, y: kind (1 = optimiser trail)
layout(location = 6) in vec3 aGal;    // spiral galaxy (opening sequence)

uniform mat4 uProj;
uniform mat4 uView;
uniform vec4 uW;          // shape weights: name, cloud, surface, rings
uniform vec4 uS;          // shape scales (world units)
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform mat3 uRc;
uniform mat3 uRs;
uniform mat3 uRr;
uniform mat3 uRg;
uniform float uWg;        // galaxy weight
uniform float uSg;        // galaxy scale
uniform float uTime;
uniform float uNoise;     // diffusion sigma, 0..1
uniform float uSpread;    // world size of full noise
uniform float uShift;     // resample seed
uniform vec2 uMouse;
uniform float uMouseF;
uniform float uMouseR;
uniform float uPR;
uniform float uSize;
uniform float uSwirl;     // spiral angle (intro: noise organising into a galaxy)
uniform float uCollapse;  // 0..1 implosion toward uCC
uniform vec2 uCC;         // swirl / collapse centre
uniform float uHeatAdd;   // extra heat (compression glow)
uniform float uDepth;     // extra z scatter (scroll dive starfield)

out float vHeat;
out float vA;
out float vKind;

void main() {
  float s = aSeed.x;
  vec3 p = (aName * uS.x + uC0) * uW.x
         + (uRc * aCloud * uS.y + uC1) * uW.y
         + (uRs * aSurf * uS.z + uC2) * uW.z
         + (uRr * aRing * uS.w + uC3) * uW.w
         + (uRg * aGal * uSg) * uWg;

  float scale = dot(uS, uW) + uSg * uWg;
  float t = uTime * 0.6 + s * 40.0;
  p += vec3(sin(t * 1.7), cos(t * 1.3), sin(t * 1.1)) * 0.0035 * scale;

  // forward diffusion: x_t = x_0 + sigma * eps, with eps slowly rotating so it feels alive
  float ph = uTime * 0.3 + s * 25.0 + uShift;
  vec3 eps = aNoise * cos(ph) + aNoise.yzx * sin(ph);
  p += eps * uNoise * uSpread;
  p.z += aNoise.z * uDepth;

  // differential rotation: the inner field turns faster, so noise winds into spiral arms
  vec2 q = p.xy - uCC;
  float rr = length(q);
  float ang = uSwirl / (0.45 + rr * 0.9);
  float ca = cos(ang);
  float sa = sin(ang);
  p.xy = uCC + vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca);

  // staggered implosion into a single point
  float kc = clamp(uCollapse * 1.7 - fract(s * 5.13) * 0.7, 0.0, 1.0);
  kc = kc * kc * (3.0 - 2.0 * kc);
  p = mix(p, vec3(uCC, 0.0), kc);

  // the cursor perturbs the field and heats it
  vec2 d = p.xy - uMouse;
  float dl = length(d);
  float infl = exp(-(dl * dl) / (uMouseR * uMouseR)) * uMouseF;
  p.xy += (d / (dl + 1e-4)) * infl * uMouseR * 0.55;
  p.z += infl * uMouseR * 0.5;

  vec4 mv = uView * vec4(p, 1.0);
  gl_Position = uProj * mv;

  float heat = clamp(uNoise * 1.15 + infl * 1.1 + uHeatAdd, 0.0, 1.0);
  vHeat = heat;
  vKind = aSeed.y * uW.z;
  float depth = max(-mv.z, 0.05);
  gl_PointSize = min(uSize * uPR * (0.6 + 0.8 * fract(s * 7.13)) * (5.0 / depth) * (1.0 + heat * 0.9 + vKind * 0.6), 70.0 * uPR);
  // particles about to pass the lens fade out instead of filling the screen
  vA = (0.42 + 0.58 * fract(s * 3.71)) * smoothstep(0.12, 0.85, depth);
}
`;

export const FRAG = /* glsl */ `#version 300 es
precision highp float;
in float vHeat;
in float vA;
in float vKind;
uniform float uAlpha;
out vec4 outColor;
${MAGMA_GLSL}
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float a = 1.0 - r2;
  a *= a;
  vec3 cold = vec3(0.93, 0.93, 0.955);
  vec3 hot = magma(mix(0.93, 0.3, vHeat));
  vec3 col = mix(cold, hot, smoothstep(0.0, 0.32, vHeat));
  col = mix(col, magma(0.74), clamp(vKind, 0.0, 1.0));
  float al = a * vA * uAlpha * (1.0 + vKind * 0.6);
  outColor = vec4(col * al, al);
}
`;
