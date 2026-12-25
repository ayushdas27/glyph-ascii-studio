/* ==========================================================================
   Procedural Sample Artworks & Animated Video Loops
   Lets users experience crisp Image & Video ASCII conversion instantly
   before uploading their own files.
   ========================================================================== */

/**
 * Generates an offscreen canvas with one of the built-in sample images:
 * - 'eyes': High-contrast dramatic close-up portrait eyes (Reference 1 vibe)
 * - 'prism': Vivid iridescent sphere with neon amber/cyan/magenta glow
 * - 'dune': Warm solar horizon & silhouette (Reference 2 vibe)
 */
export function createSampleImage(name = 'eyes', width = 960, height = 560) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  if (name === 'eyes') {
    // Deep chiaroscuro skin/face gradient
    const bg = ctx.createRadialGradient(width * 0.5, height * 0.52, 40, width * 0.5, height * 0.5, width * 0.62);
    bg.addColorStop(0, '#f2e8dc');
    bg.addColorStop(0.32, '#c8b6a2');
    bg.addColorStop(0.62, '#4a3d33');
    bg.addColorStop(0.88, '#100c0a');
    bg.addColorStop(1, '#020202');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle nose bridge highlight
    const nose = ctx.createLinearGradient(width * 0.44, 0, width * 0.56, 0);
    nose.addColorStop(0, 'rgba(0,0,0,0.4)');
    nose.addColorStop(0.5, 'rgba(255,250,242,0.55)');
    nose.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = nose;
    ctx.fillRect(width * 0.44, height * 0.38, width * 0.12, height * 0.62);

    // Helper to draw a sculptural luminous eye
    const drawEye = (cx, cy, scaleX, isRight) => {
      ctx.save();
      ctx.translate(cx, cy);

      // Soft eye socket shadow
      const socket = ctx.createRadialGradient(0, -8, 12, 0, 0, 165 * scaleX);
      socket.addColorStop(0, 'rgba(12, 8, 6, 0.72)');
      socket.addColorStop(0.55, 'rgba(25, 18, 14, 0.42)');
      socket.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = socket;
      ctx.beginPath();
      ctx.ellipse(0, 0, 165 * scaleX, 95, 0, 0, Math.PI * 2);
      ctx.fill();

      // Almond sclera
      ctx.beginPath();
      ctx.moveTo(-115 * scaleX, 6);
      ctx.bezierCurveTo(-55 * scaleX, -58, 55 * scaleX, -58, 118 * scaleX, 4);
      ctx.bezierCurveTo(55 * scaleX, 50, -55 * scaleX, 50, -115 * scaleX, 6);
      ctx.closePath();

      const sclera = ctx.createRadialGradient(0, -4, 15, 0, 0, 120 * scaleX);
      sclera.addColorStop(0, '#ffffff');
      sclera.addColorStop(0.65, '#d9d0c7');
      sclera.addColorStop(1, '#584e46');
      ctx.fillStyle = sclera;
      ctx.fill();

      ctx.save();
      ctx.clip();

      // Iris
      const ix = isRight ? -6 : 6;
      const iris = ctx.createRadialGradient(ix, -2, 10, ix, 0, 44);
      iris.addColorStop(0, '#090909');
      iris.addColorStop(0.38, '#1b1a19');
      iris.addColorStop(0.7, '#4c4640');
      iris.addColorStop(1, '#120f0d');
      ctx.fillStyle = iris;
      ctx.beginPath();
      ctx.arc(ix, 0, 44, 0, Math.PI * 2);
      ctx.fill();

      // Pupil
      ctx.fillStyle = '#030303';
      ctx.beginPath();
      ctx.arc(ix, 0, 21, 0, Math.PI * 2);
      ctx.fill();

      // Catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ix - 13, -13, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ix + 12, 10, 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Upper lash line / crease
      ctx.strokeStyle = '#050404';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-120 * scaleX, 8);
      ctx.bezierCurveTo(-55 * scaleX, -62, 55 * scaleX, -62, 122 * scaleX, 5);
      ctx.stroke();

      // Eyebrow arch
      ctx.strokeStyle = 'rgba(12, 9, 7, 0.9)';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(-125 * scaleX, -76);
      ctx.quadraticCurveTo(0, -132, 126 * scaleX, -74);
      ctx.stroke();

      // Lower eyelid rim highlight
      ctx.strokeStyle = 'rgba(255, 245, 232, 0.65)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-85 * scaleX, 34);
      ctx.quadraticCurveTo(0, 62, 85 * scaleX, 34);
      ctx.stroke();

      ctx.restore();
    };

    drawEye(width * 0.29, height * 0.54, 1.0, false);
    drawEye(width * 0.72, height * 0.52, 0.96, true);

    // Classic forehead bindi dot
    ctx.fillStyle = '#090706';
    ctx.beginPath();
    ctx.arc(width * 0.505, height * 0.34, 11, 0, Math.PI * 2);
    ctx.fill();

    // Diagonal hair strands across top-left
    ctx.strokeStyle = '#070605';
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.lineWidth = 18 + i * 3;
      ctx.beginPath();
      ctx.moveTo(width * (0.38 + i * 0.045), -10);
      ctx.quadraticCurveTo(width * (0.18 + i * 0.03), height * 0.22, -20, height * (0.38 + i * 0.07));
      ctx.stroke();
    }

    // Cheek shadow vignette
    const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, width * 0.2, width * 0.5, height * 0.5, width * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.88)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  } else if (name === 'prism') {
    ctx.fillStyle = '#030306';
    ctx.fillRect(0, 0, width, height);

    // Ambient neon halos
    const halo1 = ctx.createRadialGradient(width * 0.35, height * 0.45, 20, width * 0.35, height * 0.45, 340);
    halo1.addColorStop(0, 'rgba(255, 198, 66, 0.9)');
    halo1.addColorStop(0.5, 'rgba(255, 76, 120, 0.4)');
    halo1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo1;
    ctx.fillRect(0, 0, width, height);

    const halo2 = ctx.createRadialGradient(width * 0.68, height * 0.55, 20, width * 0.68, height * 0.55, 340);
    halo2.addColorStop(0, 'rgba(64, 224, 255, 0.9)');
    halo2.addColorStop(0.5, 'rgba(130, 72, 255, 0.45)');
    halo2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo2;
    ctx.fillRect(0, 0, width, height);

    // Glowing rings
    ctx.lineWidth = 10;
    const rings = [
      { rx: 280, ry: 85, rot: -0.35, col: '#ffcf6e' },
      { rx: 260, ry: 78, rot: 0.42, col: '#5be7ff' },
    ];
    for (const ring of rings) {
      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.rotate(ring.rot);
      ctx.strokeStyle = ring.col;
      ctx.beginPath();
      ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Main sphere
    const sph = ctx.createRadialGradient(width * 0.43, height * 0.36, 18, width * 0.5, height * 0.5, 175);
    sph.addColorStop(0, '#fff9e6');
    sph.addColorStop(0.28, '#ffb830');
    sph.addColorStop(0.58, '#ff3d7f');
    sph.addColorStop(0.84, '#4328ff');
    sph.addColorStop(1, '#09061a');
    ctx.fillStyle = sph;
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.5, 165, 0, Math.PI * 2);
    ctx.fill();

    // Specular rim
    ctx.strokeStyle = 'rgba(160, 250, 255, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.5, 165, 0.3, 2.2);
    ctx.stroke();
  } else {
    // 'dune' — fiery solar beam & horizon inspired by Reference 2
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, '#fff25e');
    g.addColorStop(0.26, '#f77f1d');
    g.addColorStop(0.52, '#5a1e0a');
    g.addColorStop(0.78, '#0c0705');
    g.addColorStop(1, '#2d1308');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);

    // Radiant sun burst top-left
    const sun = ctx.createRadialGradient(width * 0.22, height * 0.26, 10, width * 0.22, height * 0.26, 360);
    sun.addColorStop(0, '#ffffff');
    sun.addColorStop(0.22, '#ffe94d');
    sun.addColorStop(0.55, 'rgba(255, 118, 18, 0.55)');
    sun.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, width, height);

    // Dark diagonal ridge
    ctx.fillStyle = '#070403';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.72);
    ctx.bezierCurveTo(width * 0.28, height * 0.42, width * 0.58, height * 0.88, width, height * 0.52);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Glowing rim light along dune crest
    ctx.strokeStyle = 'rgba(255, 206, 86, 0.85)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.72);
    ctx.bezierCurveTo(width * 0.28, height * 0.42, width * 0.58, height * 0.88, width, height * 0.52);
    ctx.stroke();

    // Orbiting eclipse sphere
    const orb = ctx.createRadialGradient(width * 0.62, height * 0.34, 8, width * 0.66, height * 0.38, 72);
    orb.addColorStop(0, '#ffd978');
    orb.addColorStop(0.4, '#c44d15');
    orb.addColorStop(1, '#120804');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(width * 0.66, height * 0.38, 72, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

/**
 * Renders a single animated frame for the built-in live Video demos
 * (`nebula` or `rings`).
 */
export function renderVideoDemoFrame(canvas, mode = 'nebula', t = 0) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#040302';
  ctx.fillRect(0, 0, w, h);

  if (mode === 'nebula') {
    // Smooth swirling colourful plasma orbs
    const orbs = [
      { x: 0.5 + 0.28 * Math.cos(t * 0.9), y: 0.5 + 0.24 * Math.sin(t * 1.1), r: 220, c1: '#ffe066', c2: 'rgba(245, 110, 15, 0)' },
      { x: 0.5 + 0.3 * Math.cos(t * 0.7 + 2.1), y: 0.5 + 0.25 * Math.sin(t * 1.3 + 0.8), r: 240, c1: '#ff3d7f', c2: 'rgba(130, 20, 160, 0)' },
      { x: 0.5 + 0.24 * Math.sin(t * 0.8 + 4.2), y: 0.5 + 0.28 * Math.cos(t * 0.6 + 1.5), r: 230, c1: '#3ae3ff', c2: 'rgba(20, 60, 220, 0)' },
      { x: 0.5 + 0.16 * Math.cos(t * 1.5), y: 0.5 + 0.16 * Math.sin(t * 1.5), r: 160, c1: '#ffffff', c2: 'rgba(255, 220, 120, 0)' },
    ];

    ctx.globalCompositeOperation = 'lighter';
    for (const o of orbs) {
      const gx = o.x * w;
      const gy = o.y * h;
      const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, o.r);
      grad.addColorStop(0, o.c1);
      grad.addColorStop(1, o.c2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalCompositeOperation = 'source-over';
  } else {
    // 'rings' — Kinetic Solar Gyroscope
    const cx = w * 0.5;
    const cy = h * 0.5;

    // Warm center core
    const core = ctx.createRadialGradient(cx, cy, 8, cx, cy, 120);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.35, '#ffcf6e');
    core.addColorStop(0.7, '#d9531e');
    core.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.fill();

    // Rotating 3D-like orbital ellipses
    const colors = ['#ffe596', '#ff8a3d', '#ff4d82', '#52e0ff'];
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (0.45 + i * 0.18) * (i % 2 === 0 ? 1 : -1) + i * 0.65);
      const rx = 115 + i * 44;
      const ry = 38 + Math.abs(Math.sin(t * 0.9 + i)) * 90;
      ctx.strokeStyle = colors[i];
      ctx.lineWidth = 10 - i;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Orbiting dot
      const ang = t * (1.8 - i * 0.25) + i * 1.4;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * rx, Math.sin(ang) * ry, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
