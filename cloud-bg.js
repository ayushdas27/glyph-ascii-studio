/* ==========================================================================
   Interactive Noisy Cloudy WebGL Background
   Domain-warped FBM smoke/clouds + animated film grain + cursor-reactive
   swirl & illumination (no flat gradient beams).
   ========================================================================== */

export function initCloudBackground(canvas) {
  if (!canvas) return () => {};

  const gl =
    canvas.getContext('webgl', { alpha: false, antialias: false, depth: false }) ||
    canvas.getContext('experimental-webgl');

  if (!gl) {
    // Graceful Canvas 2D fallback if WebGL is unavailable
    return initCanvas2DFallback(canvas);
  }

  const vertSrc = `
    attribute vec2 a_pos;
    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const fragSrc = `
    precision mediump float;

    uniform vec2 u_resolution;
    uniform float u_time;
    uniform vec2 u_mouse;
    uniform vec2 u_mouseVel;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);

      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));

      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.5;
      mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
      for (int i = 0; i < 5; i++) {
        v += amp * noise(p);
        p = rot * p * 2.02 + vec2(1.7, 9.2);
        amp *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / u_resolution.xy;
      float aspect = u_resolution.x / max(u_resolution.y, 1.0);
      vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

      // Mouse position in same centered aspect-corrected space
      vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0);
      vec2 toMouse = p - m;
      float dist = length(toMouse);

      // Interactive swirl & cloud displacement around cursor
      float influence = exp(-dist * dist * 5.2);
      vec2 swirl = vec2(-toMouse.y, toMouse.x) * influence * 0.42;
      vec2 drag = u_mouseVel * influence * 0.65;
      vec2 warpedP = p * 2.1 + swirl - drag;

      float t = u_time * 0.14;

      // Two-pass domain-warped FBM for organic noisy billowing clouds
      vec2 q = vec2(
        fbm(warpedP + vec2(t * 0.7, t * 0.3)),
        fbm(warpedP + vec2(5.2 - t * 0.4, 1.3 + t * 0.6))
      );

      vec2 r = vec2(
        fbm(warpedP + 3.4 * q + vec2(1.7 + t * 0.5, 9.2 - t * 0.25)),
        fbm(warpedP + 3.4 * q + vec2(8.3 - t * 0.35, 2.8 + t * 0.4))
      );

      float cloud = fbm(warpedP + 2.8 * r);

      // Whisper-thin dark cosmic dust — almost pitch-black space so the
      // giant rotating ASCII black hole completely commands the viewport.
      float density = smoothstep(0.32, 0.96, cloud);
      float haze = smoothstep(0.20, 0.92, fbm(warpedP * 1.1 - r * 0.8 + vec2(t * 0.2)));

      vec3 cVoid   = vec3(0.008, 0.005, 0.003);  // deep pitch-black space
      vec3 cBrown  = vec3(0.048, 0.020, 0.007);  // barely-there smoky brown
      vec3 cOrange = vec3(0.115, 0.046, 0.012);  // faint ember haze

      vec3 col = mix(cVoid, cBrown, density * 0.58);
      col = mix(col, cOrange, density * haze * 0.32);

      // Subtle warm glow only near cursor
      float glow = influence * (0.06 + 0.14 * density);
      col += vec3(0.75, 0.36, 0.09) * glow;

      // Deep edge vignette
      float vig = 1.0 - smoothstep(0.38, 1.25, length(p));
      col *= mix(0.35, 1.0, vig);

      // Fine subtle film grain
      float grain = hash(gl_FragCoord.xy + fract(u_time * 13.7) * 512.0);
      col += (grain - 0.5) * 0.028;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, vertSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return initCanvas2DFallback(canvas);

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    return initCanvas2DFallback(canvas);
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  const posLoc = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, 'u_resolution');
  const uTime = gl.getUniformLocation(prog, 'u_time');
  const uMouse = gl.getUniformLocation(prog, 'u_mouse');
  const uMouseVel = gl.getUniformLocation(prog, 'u_mouseVel');

  let mouseX = 0.5;
  let mouseY = 0.5;
  let targetX = 0.5;
  let targetY = 0.5;
  let velX = 0;
  let velY = 0;
  let rafId = null;

  const resize = () => {
    // Render at slightly reduced DPR for silky 60fps organic softness
    const scale = Math.min(window.devicePixelRatio || 1, 1.0) * 0.72;
    canvas.width = Math.max(1, Math.floor(window.innerWidth * scale));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const onMove = (e) => {
    targetX = e.clientX / Math.max(window.innerWidth, 1);
    targetY = 1.0 - e.clientY / Math.max(window.innerHeight, 1);
  };

  const onTouch = (e) => {
    if (!e.touches.length) return;
    targetX = e.touches[0].clientX / Math.max(window.innerWidth, 1);
    targetY = 1.0 - e.touches[0].clientY / Math.max(window.innerHeight, 1);
  };

  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', onMove, { passive: true });
  window.addEventListener('touchmove', onTouch, { passive: true });
  resize();

  const start = performance.now();
  const frame = (now) => {
    const prevX = mouseX;
    const prevY = mouseY;
    mouseX += (targetX - mouseX) * 0.06;
    mouseY += (targetY - mouseY) * 0.06;
    velX = velX * 0.88 + (mouseX - prevX) * 2.4;
    velY = velY * 0.88 + (mouseY - prevY) * 2.4;

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, (now - start) * 0.001);
    gl.uniform2f(uMouse, mouseX, mouseY);
    gl.uniform2f(uMouseVel, velX, velY);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    rafId = requestAnimationFrame(frame);
  };
  rafId = requestAnimationFrame(frame);

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('touchmove', onTouch);
  };
}

function initCanvas2DFallback(canvas) {
  const ctx = canvas.getContext('2d');
  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx.fillStyle = '#090909';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };
  window.addEventListener('resize', resize);
  resize();
  return () => window.removeEventListener('resize', resize);
}
