/* ==========================================================================
   Real-Time Kerr / Schwarzschild Black Hole Raytracer (WebGL GLSL)
   Implements:
   1. Schwarzschild radius:        r_s = 2GM / c^2  (naturalized G = c = 1)
   2. Kerr spin parameter:         a   = J / Mc     (0 < a < 1)
   3. Boyer-Lindquist radial term: Δ   = r^2 - 2Mr + a^2
   4. Geodesic light bending via   RK4 (4th-order Runge-Kutta) integration
   5. Relativistic Doppler beaming & gravitational redshift on the
      Keplerian rotating accretion disk.
   ========================================================================== */

export function createBlackHoleSim(width = 360, height = 202) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const gl =
    canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true }) ||
    canvas.getContext('experimental-webgl', { preserveDrawingBuffer: true });

  if (!gl) {
    return null;
  }

  const vertSrc = `
    attribute vec2 a_pos;
    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const fragSrc = `
    precision highp float;

    uniform vec2 u_res;
    uniform float u_time;
    uniform vec2 u_mouse;

    // -----------------------------------------------------------------------
    // Physical constants (naturalized units: G = 1, c = 1)
    // -----------------------------------------------------------------------
    const float M   = 1.0;                 // Black hole mass
    const float RS  = 2.0 * M;             // Schwarzschild radius: r_s = 2GM/c^2
    const float A   = 0.86 * M;            // Kerr spin parameter:  a = J/Mc
    const float R_H = M + sqrt(M * M - A * A); // Outer Kerr horizon: Δ = 0
    const float R_IN  = 2.35;              // Inner edge of accretion disk
    const float R_OUT = 11.80;             // Extended outer edge of accretion disk
    const float DISK_HALF_H = 0.24;        // Disk vertical thickness

    // -----------------------------------------------------------------------
    // Procedural noise for rotating accretion disk turbulence
    // -----------------------------------------------------------------------
    float hash(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 5; i++) {
        v += amp * noise(p);
        p = rot * p * 2.08 + vec2(3.1, 1.7);
        amp *= 0.5;
      }
      return v;
    }

    // -----------------------------------------------------------------------
    // Geodesic acceleration (Schwarzschild + Kerr frame-dragging spin)
    // d^2 r / dλ^2 = -1.5 * r_s * h^2 * r / r^5  +  frame-drag term(a)
    // -----------------------------------------------------------------------
    vec3 geodesicAccel(vec3 pos, vec3 vel) {
      float r2 = dot(pos, pos);
      float r  = sqrt(max(r2, 0.0001));
      vec3  hVec = cross(pos, vel);
      float h2 = dot(hVec, hVec);

      // Primary gravitational lensing deflection
      float invR5 = 1.0 / max(r2 * r2 * r, 0.0001);
      vec3 acc = -1.5 * RS * h2 * invR5 * pos;

      // Kerr spin frame-dragging perturbation proportional to spin parameter a
      vec3 spinAxis = vec3(0.0, 1.0, 0.0);
      vec3 drag = cross(spinAxis, vel) * (A * RS / max(r2 * r, 0.25)) * 0.42;

      return acc + drag;
    }

    // -----------------------------------------------------------------------
    // 4th-order Runge-Kutta (RK4) geodesic integrator
    // -----------------------------------------------------------------------
    void rk4Step(inout vec3 pos, inout vec3 vel, float dt) {
      vec3 k1p = vel;
      vec3 k1v = geodesicAccel(pos, vel);

      vec3 p2  = pos + 0.5 * dt * k1p;
      vec3 v2  = vel + 0.5 * dt * k1v;
      vec3 k2p = v2;
      vec3 k2v = geodesicAccel(p2, v2);

      vec3 p3  = pos + 0.5 * dt * k2p;
      vec3 v3  = vel + 0.5 * dt * k2v;
      vec3 k3p = v3;
      vec3 k3v = geodesicAccel(p3, v3);

      vec3 p4  = pos + dt * k3p;
      vec3 v4  = vel + dt * k3v;
      vec3 k4p = v4;
      vec3 k4v = geodesicAccel(p4, v4);

      pos += (dt / 6.0) * (k1p + 2.0 * k2p + 2.0 * k3p + k4p);
      vel  = normalize(vel + (dt / 6.0) * (k1v + 2.0 * k2v + 2.0 * k3v + k4v));
    }

    // -----------------------------------------------------------------------
    // Sample rotating accretion disk with Keplerian swirl + Doppler beaming
    // -----------------------------------------------------------------------
    vec3 shadeDisk(vec3 p, vec3 rayDir, float t) {
      float r = length(p.xz);
      if (r < R_IN || r > R_OUT) return vec3(0.0);

      // Boyer-Lindquist radial metric term: Δ = r^2 - 2Mr + a^2
      float delta = r * r - 2.0 * M * r + A * A;
      float gravRedshift = sqrt(clamp(delta / (r * r), 0.14, 1.0));

      // Keplerian angular velocity ω(r) ∝ 1 / (r^(3/2) + a)
      float phi = atan(p.z, p.x);
      float omega = 2.65 / (pow(r, 1.25) + A * 0.4);
      float swirlAngle = phi + t * omega * 2.1 - r * 0.58;

      // Swirling turbulent gas bands
      vec2 diskUV = vec2(cos(swirlAngle), sin(swirlAngle)) * (r * 0.92);
      float bands = fbm(diskUV * 1.45 + vec2(t * 0.25, -t * 0.18));
      float streaks = 0.5 + 0.5 * sin(swirlAngle * 3.0 + r * 3.4 - t * 1.8);
      float density = mix(0.32, 1.15, bands) * mix(0.62, 1.22, streaks);

      // Smooth radial fade (bright inner photon edge -> extended tapering outer edge)
      float innerFade = smoothstep(R_IN, R_IN + 0.65, r);
      float outerFade = 1.0 - smoothstep(R_OUT - 4.2, R_OUT, r);
      float verticalFade = exp(-(p.y * p.y) / (DISK_HALF_H * DISK_HALF_H * 0.42));
      float radialHot = pow(clamp(1.0 - (r - R_IN) / (R_OUT - R_IN), 0.0, 1.0), 1.15);

      float intensity = density * innerFade * outerFade * verticalFade * (0.35 + 1.35 * radialHot);

      // Relativistic Doppler beaming: approaching side brighter/whiter,
      // receding side dimmer/deeper orange-brown-red
      vec3 diskVelDir = normalize(vec3(-p.z, 0.0, p.x));
      float beta = clamp(sqrt(M / max(r, 1.2)) * 0.68, 0.0, 0.72);
      float gamma = 1.0 / sqrt(max(1.0 - beta * beta, 0.15));
      float cosTheta = dot(diskVelDir, -rayDir);
      float doppler = 1.0 / max(gamma * (1.0 - beta * cosTheta), 0.25);
      float beaming = pow(clamp(doppler, 0.42, 2.15), 1.55);

      // Temperature color ramp (strictly deep brown -> orange -> yellow -> white-hot)
      float temp = clamp(radialHot * 0.78 + beaming * 0.38 - 0.18, 0.0, 1.0);
      vec3 cBrown  = vec3(0.32, 0.10, 0.02);
      vec3 cOrange = vec3(0.95, 0.38, 0.06);
      vec3 cYellow = vec3(1.00, 0.78, 0.28);
      vec3 cWhite  = vec3(1.00, 0.96, 0.86);

      vec3 col = mix(cBrown, cOrange, smoothstep(0.0, 0.38, temp));
      col = mix(col, cYellow, smoothstep(0.32, 0.72, temp));
      col = mix(col, cWhite, smoothstep(0.68, 1.0, temp));

      return col * intensity * beaming * gravRedshift * 0.78;
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);

      // Camera stays locked looking directly at the centered Gargantua
      // with subtle gentle mouse tilt for depth
      float camTiltX = (u_mouse.y - 0.5) * 0.18;
      float camYaw   = (u_mouse.x - 0.5) * 0.22;
      float pitch    = 0.16 + camTiltX; // slight Interstellar vantage point above disk plane

      float camDist = 23.0;
      vec3 ro = vec3(
        sin(camYaw) * cos(pitch) * camDist,
        sin(pitch) * camDist,
        cos(camYaw) * cos(pitch) * camDist
      );

      vec3 target = vec3(0.0, 0.0, 0.0);
      vec3 fwd = normalize(target - ro);
      vec3 worldUp = normalize(vec3(0.16, 1.0, 0.0)); // iconic slight Gargantua tilt
      vec3 right = normalize(cross(fwd, worldUp));
      vec3 up = cross(right, fwd);

      vec3 rd = normalize(fwd * 1.35 + right * uv.x + up * uv.y);

      vec3 pos = ro;
      vec3 vel = rd;
      vec3 accum = vec3(0.0);
      float trans = 1.0;

      // RK4 Geodesic ray-marching loop (enhanced accuracy)
      for (int i = 0; i < 96; i++) {
        float r = length(pos);

        // Captured by Kerr event horizon (Δ = r^2 - 2Mr + a^2 <= 0)
        if (r <= R_H * 1.04) {
          trans = 0.0;
          break;
        }

        // Escaped to infinity
        if (r > 34.0) break;

        // Adaptive step size: tighter near event horizon & disk plane
        float h = clamp(r * 0.088, 0.10, 0.56);
        vec3 prevPos = pos;
        rk4Step(pos, vel, h);

        // Volumetric accretion disk intersection (plane y = 0 + thin slab)
        bool crossedPlane = (prevPos.y * pos.y <= 0.0);
        if (crossedPlane || abs(pos.y) < DISK_HALF_H * 1.75) {
          vec3 sampleP = crossedPlane
            ? mix(prevPos, pos, abs(prevPos.y) / max(abs(prevPos.y) + abs(pos.y), 0.0001))
            : pos;
          vec3 diskLight = shadeDisk(sampleP, vel, u_time);
          float stepWeight = crossedPlane ? 1.55 : (h * 0.68);
          accum += diskLight * trans * stepWeight;
          trans *= exp(-length(diskLight) * (crossedPlane ? 0.34 : 0.11));
        }

        // Crisp double-layer Einstein photon ring just outside the event horizon
        if (r > R_H * 1.05 && r < RS * 1.56) {
          float primaryRing = exp(-(r - RS * 1.15) * (r - RS * 1.15) * 22.0);
          float secondaryHalo = exp(-(r - RS * 1.24) * (r - RS * 1.24) * 6.5);
          accum += vec3(1.0, 0.88, 0.58) * primaryRing * 0.052 * trans;
          accum += vec3(0.95, 0.52, 0.16) * secondaryHalo * 0.022 * trans;
        }
      }

      // Soft tone mapping (Reinhard-like) for crisp ASCII contrast
      vec3 col = accum / (1.0 + accum * 0.55);
      col = pow(max(col, vec3(0.0)), vec3(0.92));

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('BlackHole shader error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, vertSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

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

  const uRes = gl.getUniformLocation(prog, 'u_res');
  const uTime = gl.getUniformLocation(prog, 'u_time');
  const uMouse = gl.getUniformLocation(prog, 'u_mouse');

  let mx = 0.5;
  let my = 0.5;
  let tmx = 0.5;
  let tmy = 0.5;

  return {
    canvas,
    setMouse(nx, ny) {
      tmx = nx;
      tmy = ny;
    },
    render(timeSec) {
      mx += (tmx - mx) * 0.08;
      my += (tmy - my) * 0.08;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, timeSec);
      gl.uniform2f(uMouse, mx, my);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return canvas;
    },
  };
}
