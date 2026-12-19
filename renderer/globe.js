// Вращающийся точечный глобус на canvas. Режимы: idle (медленно крутится), connecting (разгон, сканирующее кольцо,
// рисуется дуга до сервера), connected (глобус доворачивается к трассе, по дуге бежит пульс, узлы пульсируют).
(function () {
  const D2R = Math.PI / 180, TAU = Math.PI * 2;
  const mask = window.LAND_MASK || [];
  const dots = [];
  for (let y = 0; y < mask.length; y++) for (let x = 0; x < mask[y].length; x++) {
    if (mask[y][x] === '1') {
      // небольшой разброс внутри клетки — выглядит как «точечная карта», а не сетка
      const lat = (90 - (y + 0.5) * 2) * D2R, lon = (-180 + (x + 0.5) * 2) * D2R;
      dots.push([lat, lon]);
      dots.push([lat + 0.012, lon + 0.017]);
    }
  }
  let cv, ctx, W = 0, H = 0, dpr = 1, raf = 0, t = 0;
  let lon0 = 0.6, lat0 = 0.35, spin = 0.0035, spinTarget = 0.0035;
  let mode = 'idle', me = null, srv = null, arcP = 0, scan = -1, hue = 0, onTags = null;

  const lerp = (a, b, k) => a + (b - a) * k;
  function project(lat, lon, R, rr) {
    const dl = lon - lon0, cl = Math.cos(lat), sl = Math.sin(lat);
    const x = cl * Math.sin(dl);
    const y = Math.cos(lat0) * sl - Math.sin(lat0) * cl * Math.cos(dl);
    const z = Math.sin(lat0) * sl + Math.cos(lat0) * cl * Math.cos(dl);
    return { x: W / 2 + x * R * rr, y: H / 2 - y * R * rr, z };
  }
  function color(a) {
    // idle: фиолетовый -> connecting: к голубому -> connected: фиолетовый с зелёными узлами
    const r = Math.round(lerp(167, 96, hue)), g = Math.round(lerp(139, 190, hue)), b = Math.round(lerp(250, 255, hue));
    return `rgba(${r},${g},${b},${a})`;
  }
  function resize() {
    const r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function slerp(a, b, k) {  // точки на большом круге между двумя (lat, lon)
    const v = (la, lo) => [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
    const p = v(a.lat * D2R, a.lon * D2R), q = v(b.lat * D2R, b.lon * D2R);
    const dot = Math.min(1, Math.max(-1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])), om = Math.acos(dot) || 1e-6, s = Math.sin(om);
    const A = Math.sin((1 - k) * om) / s, B = Math.sin(k * om) / s;
    const x = A * p[0] + B * q[0], y = A * p[1] + B * q[1], z = A * p[2] + B * q[2];
    return [Math.asin(z), Math.atan2(y, x)];
  }
  function frame() {
    raf = requestAnimationFrame(frame); t += 1;
    if (!W || !H) return;
    const R = Math.min(W, H) * 0.40;
    ctx.clearRect(0, 0, W, H);
    // плавные переходы параметров
    hue = lerp(hue, mode === 'connecting' ? 1 : 0, 0.05);
    spin = lerp(spin, spinTarget, 0.04);
    if (mode === 'connected' && me && srv) {
      const mid = slerp(me, srv, 0.5);
      let d = mid[1] - lon0; d = Math.atan2(Math.sin(d), Math.cos(d));
      lon0 += d * 0.03; lat0 = lerp(lat0, Math.max(-0.2, Math.min(0.75, mid[0])), 0.03);
    } else { lon0 += spin; lat0 = lerp(lat0, 0.35, 0.02); }

    // свечение за шаром
    const gl = ctx.createRadialGradient(W / 2, H / 2, R * 0.6, W / 2, H / 2, R * 1.55);
    gl.addColorStop(0, color(0.0)); gl.addColorStop(0.55, color(0.17 + 0.08 * Math.sin(t / 30))); gl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
    const body = ctx.createRadialGradient(W / 2 - R * 0.3, H / 2 - R * 0.3, R * 0.1, W / 2, H / 2, R);
    body.addColorStop(0, 'rgba(60,40,130,.35)'); body.addColorStop(1, 'rgba(10,8,30,.55)');
    ctx.beginPath(); ctx.arc(W / 2, H / 2, R, 0, TAU); ctx.fillStyle = body; ctx.fill();

    // задние орбиты
    orbit(R, 1.42, 0.38, -0.35, 0, true); orbit(R, 1.62, 0.32, 0.22, 1, true);

    // точки суши
    for (let i = 0; i < dots.length; i++) {
      const p = project(dots[i][0], dots[i][1], R, 1);
      if (p.z > 0) { ctx.fillStyle = color(0.25 + 0.75 * p.z); ctx.fillRect(p.x - 1.1, p.y - 1.1, 2.2, 2.2); }
      else { ctx.fillStyle = color(0.10); ctx.fillRect(p.x - 0.8, p.y - 0.8, 1.6, 1.6); }
    }
    // кромка
    ctx.beginPath(); ctx.arc(W / 2, H / 2, R, 0, TAU); ctx.strokeStyle = color(0.45); ctx.lineWidth = 1.4; ctx.stroke();

    // сканирующее кольцо при подключении
    if (mode === 'connecting') {
      scan += 0.012; if (scan > 1) scan = 0;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, R * (0.2 + scan * 1.1), 0, TAU);
      ctx.strokeStyle = `rgba(120,200,255,${0.6 * (1 - scan)})`; ctx.lineWidth = 2; ctx.stroke();
    }

    // дуга и узлы
    let meP = null, srvP = null;
    if (me) meP = project(me.lat * D2R, me.lon * D2R, R, 1);
    if (srv) srvP = project(srv.lat * D2R, srv.lon * D2R, R, 1);
    if (me && srv && (mode === 'connecting' || mode === 'connected')) {
      arcP = mode === 'connected' ? Math.min(1, arcP + 0.04) : Math.min(0.92, arcP + 0.006);
      const N = 70, pts = [];
      for (let i = 0; i <= N * arcP; i++) {
        const k = i / N, [la, lo] = slerp(me, srv, k), lift = 1 + 0.28 * Math.sin(Math.PI * k);
        pts.push(project(la, lo, R, lift));
      }
      ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      for (let i = 1; i < pts.length; i++) {
        if (pts[i].z < -0.05 || pts[i - 1].z < -0.05) continue;
        ctx.strokeStyle = mode === 'connected' ? `rgba(110,231,183,${0.35 + 0.5 * (i / pts.length)})` : color(0.3 + 0.6 * (i / pts.length));
        ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
      }
      if (mode === 'connected' && pts.length > 2) {   // бегущий пульс
        const k = (t % 90) / 90, [la, lo] = slerp(me, srv, k), pp = project(la, lo, R, 1 + 0.28 * Math.sin(Math.PI * k));
        if (pp.z > -0.05) { ctx.beginPath(); ctx.arc(pp.x, pp.y, 4, 0, TAU); ctx.fillStyle = '#d1fae5'; ctx.shadowColor = '#34d399'; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0; }
      }
    } else if (mode === 'idle') arcP = Math.max(0, arcP - 0.05);
    node(meP, '#a78bfa'); if (mode !== 'idle' || srv) node(srvP, mode === 'connected' ? '#34d399' : '#7dd3fc');

    // передние орбиты
    orbit(R, 1.42, 0.38, -0.35, 0, false); orbit(R, 1.62, 0.32, 0.22, 1, false);

    if (onTags) onTags(meP, srvP);
  }
  function node(p, col) {
    if (!p || p.z < 0) return;
    const pulse = (t % 70) / 70;
    ctx.beginPath(); ctx.arc(p.x, p.y, 5 + pulse * 18, 0, TAU); ctx.strokeStyle = col + Math.round((1 - pulse) * 150).toString(16).padStart(2, '0'); ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, TAU); ctx.fillStyle = '#fff'; ctx.shadowColor = col; ctx.shadowBlur = 16; ctx.fill(); ctx.shadowBlur = 0;
  }
  function orbit(R, rx, ry, tilt, ph, back) {   // эллипс-орбита со спутником; back — нижняя половина (за шаром)
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(tilt);
    ctx.beginPath();
    const a = back ? 0 : Math.PI, b = back ? Math.PI : TAU;
    ctx.ellipse(0, 0, R * rx, R * rx * ry, 0, a, b);
    ctx.strokeStyle = color(back ? 0.10 : 0.22); ctx.lineWidth = 1.2; ctx.stroke();
    const ang = (t / (mode === 'connecting' ? 40 : 130)) * (ph ? -1 : 1) + ph * 2;
    const s = Math.sin(ang), isBack = s > 0;
    if (isBack === back) { ctx.beginPath(); ctx.arc(R * rx * Math.cos(ang), R * rx * ry * s, back ? 2 : 3, 0, TAU); ctx.fillStyle = color(back ? 0.4 : 0.95); ctx.fill(); }
    ctx.restore();
  }

  window.Globe = {
    init(canvas, tagsCb) { cv = canvas; ctx = cv.getContext('2d'); onTags = tagsCb; resize(); new ResizeObserver(resize).observe(cv); if (!raf) frame(); },
    set(o) {
      if (o.mode && o.mode !== mode) { mode = o.mode; spinTarget = mode === 'connecting' ? 0.03 : mode === 'connected' ? 0.0 : 0.0035; if (mode === 'connecting') { scan = 0; arcP = 0; } }
      if ('me' in o) me = o.me && o.me.lat != null ? o.me : null;
      if ('srv' in o) srv = o.srv && o.srv.lat != null ? o.srv : null;
    },
  };
})();
