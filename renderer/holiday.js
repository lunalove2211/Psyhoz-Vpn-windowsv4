// Праздничные анимации поверх интерфейса: snow | halloween | hearts | flowers | fireworks | easter | confetti
(function () {
  const cv = document.getElementById('holiday'), ctx = cv.getContext('2d');
  let kind = 'none', items = [], raf = 0, W = 0, H = 0;
  const EMO = { snow: ['❄', '❅', '❆'], halloween: ['🎃', '🦇', '👻'], hearts: ['❤', '💜', '💖'], flowers: ['🌸', '🌷', '🌼'], easter: ['🥚', '🐣', '🌷'] };
  const COL = ['#a78bfa', '#f472b6', '#34d399', '#fbbf24', '#60a5fa'];
  function size() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
  addEventListener('resize', size); size();
  const rnd = (a, b) => a + Math.random() * (b - a);
  function spawn(first) {
    if (kind === 'fireworks') return { fw: true, x: rnd(.15, .85) * W, y: first ? rnd(.1, .5) * H : H + 10, ty: rnd(.12, .45) * H, parts: null, t: 0, c: COL[(Math.random() * COL.length) | 0] };
    if (kind === 'confetti') return { x: rnd(0, W), y: first ? rnd(-H, H) : -12, vy: rnd(1, 2.6), vx: rnd(-.6, .6), r: rnd(0, 6.28), vr: rnd(-.1, .1), w: rnd(6, 11), h: rnd(3, 6), c: COL[(Math.random() * COL.length) | 0] };
    const set = EMO[kind] || EMO.snow;
    return { x: rnd(0, W), y: first ? rnd(-H, H) : -20, vy: rnd(.6, 1.8), s: rnd(12, kind === 'snow' ? 22 : 28), ph: rnd(0, 6.28), g: set[(Math.random() * set.length) | 0], a: rnd(.45, .9) };
  }
  function loop() {
    raf = requestAnimationFrame(loop); ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      if (p.fw) {
        if (!p.parts) { p.y -= 6; if (p.y <= p.ty) { p.parts = Array.from({ length: 38 }, () => { const a = rnd(0, 6.28), v = rnd(1, 4.2); return { x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v }; }); }
          ctx.fillStyle = p.c; ctx.fillRect(p.x - 1, p.y, 2, 8); }
        else { p.t++; for (const q of p.parts) { q.x += q.vx; q.y += q.vy; q.vy += .05; q.vx *= .985; ctx.globalAlpha = Math.max(0, 1 - p.t / 70); ctx.fillStyle = p.c; ctx.fillRect(q.x, q.y, 2.5, 2.5); } ctx.globalAlpha = 1; if (p.t > 70) items[i] = spawn(false); }
        continue;
      }
      p.y += p.vy;
      if (kind === 'confetti') { p.x += p.vx; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.globalAlpha = .85; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); ctx.globalAlpha = 1; }
      else { p.ph += .02; p.x += Math.sin(p.ph) * .6; ctx.globalAlpha = p.a; ctx.font = p.s + 'px "Segoe UI Emoji","Segoe UI Symbol",sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(p.g, p.x, p.y); ctx.globalAlpha = 1; }
      if (p.y > H + 30) items[i] = spawn(false);
    }
  }
  window.Holiday = {
    set(k) {
      if (!k || k === 'none') k = 'none';
      if (k === kind) return; kind = k; cancelAnimationFrame(raf); raf = 0; ctx.clearRect(0, 0, W, H); items = [];
      if (kind === 'none') return;
      const n = kind === 'fireworks' ? 4 : kind === 'snow' ? 70 : 38;
      for (let i = 0; i < n; i++) items.push(spawn(true));
      loop();
    },
  };
})();
