// =====================================================================
// effects.js — post-processing shaders.
// GlitchShader: RGB split + scanlines + band displacement on death
// (a stylised "build failed" glitch — never injury), plus a constant
// subtle vignette and a gentle colour grade.
// =====================================================================
export const GlitchShader = {
  name: "GlitchShader",
  uniforms: {
    tDiffuse: { value: null },
    amount: { value: 0 },     // 0..1 death glitch strength
    time: { value: 0 },
    vignette: { value: 0.9 },
    tint: { value: 0 },       // 0..1 magenta danger tint
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float amount;
    uniform float time;
    uniform float vignette;
    uniform float tint;
    varying vec2 vUv;

    float rand(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }

    void main() {
      vec2 uv = vUv;
      if (amount > 0.001) {
        // horizontal band tearing
        float band = floor(uv.y * 28.0);
        float tick = floor(time * 24.0);
        float r = rand(vec2(band, tick));
        if (r < amount * 0.55) uv.x += (rand(vec2(tick, band)) - 0.5) * 0.18 * amount;
        // block dropouts
        vec2 block = floor(uv * vec2(16.0, 9.0));
        if (rand(block + tick) < amount * 0.08) uv = fract(uv + rand(block) * 0.3);
      }
      float off = amount * 0.025 + 0.0012;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + vec2(off, 0.0)).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - vec2(off, 0.0)).b;

      // scanlines + noise while glitching
      float scan = 0.5 + 0.5 * sin(vUv.y * 900.0 + time * 40.0);
      col *= 1.0 - amount * 0.45 * scan;
      col += (rand(vUv * 500.0 + time) - 0.5) * 0.12 * amount;
      // brand-coloured grade on death (magenta / violet)
      col = mix(col, col * vec3(1.25, 0.45, 1.35) + vec3(0.05, 0.0, 0.08), amount * 0.55 + tint * 0.25);

      // vignette
      vec2 d = vUv - 0.5;
      col *= 1.0 - dot(d, d) * vignette;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
