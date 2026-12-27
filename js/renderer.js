// ============================================================
//  NEURO-PET v6 Graphics Engine
//  - Clean modern sci-fi aesthetic with cached glow sprites (60fps on mobile!)
//  - 10 Distinct Evolutionary Creature Forms (Lv.1 -> Lv.10)
//  - Diverse Entities: Crystals, Firewall Nodes, Tri-Blade Drones, Glass Barriers, Danger Zones & Boss
// ============================================================

const CreatureRenderer = (() => {
  // Fast pre-rendered radial glow sprite cache (eliminates expensive mobile shadowBlur!)
  const glowCache = {};
  function getGlow(hex) {
    if (glowCache[hex]) return glowCache[hex];
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(48, 48, 2, 48, 48, 48);
    grad.addColorStop(0, hex);
    grad.addColorStop(0.32, hex + '66');
    grad.addColorStop(1, hex + '00');
    g.fillStyle = grad;
    g.fillRect(0, 0, 96, 96);
    return (glowCache[hex] = c);
  }

  function drawGlow(ctx, x, y, radius, hex, alpha = 0.55) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(getGlow(hex), x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  // Ambient floating dust particles (initialized once)
  const dust = Array.from({ length: 34 }, () => ({
    x: Math.random() * 1000,
    y: Math.random() * 650,
    r: 0.8 + Math.random() * 1.4,
    vx: (Math.random() - 0.5) * 0.18,
    vy: (Math.random() - 0.5) * 0.18,
    a: 0.12 + Math.random() * 0.22,
  }));

  function drawBackdrop(ctx, W, H, mode, tick) {
    // Clean deep midnight gradient
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 60, W * 0.5, H * 0.5, W * 0.72);
    if (mode === 'roguelike') {
      bg.addColorStop(0, '#0e0b1f'); bg.addColorStop(1, '#05060d');
    } else if (mode === 'survival') {
      bg.addColorStop(0, '#140a14'); bg.addColorStop(1, '#05060c');
    } else if (mode === 'evo_lab') {
      bg.addColorStop(0, '#091519'); bg.addColorStop(1, '#04070d');
    } else {
      bg.addColorStop(0, '#091322'); bg.addColorStop(1, '#04070e');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Clean subtle dot-matrix grid (much cleaner than heavy solid lines)
    const dotCol = mode === 'roguelike' ? 'rgba(179,136,255,0.16)'
                 : mode === 'survival'  ? 'rgba(255,107,139,0.15)'
                 : 'rgba(79,244,255,0.14)';
    ctx.fillStyle = dotCol;
    for (let x = 40; x < W; x += 40) {
      for (let y = 40; y < H; y += 40) {
        ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
      }
    }

    // Subtle floating ambient dust
    ctx.fillStyle = '#a8e6ff';
    for (const d of dust) {
      d.x = (d.x + d.vx + W) % W;
      d.y = (d.y + d.vy + H) % H;
      ctx.globalAlpha = d.a * (0.7 + 0.3 * Math.sin(tick * 0.02 + d.x));
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Sleek cyber corner frame brackets
    const bCol = mode === 'roguelike' ? 'rgba(179,136,255,0.35)'
               : mode === 'survival'  ? 'rgba(255,77,109,0.35)'
               : 'rgba(79,244,255,0.28)';
    ctx.strokeStyle = bCol;
    ctx.lineWidth = 2;
    const m = 10, len = 26;
    ctx.beginPath();
    ctx.moveTo(m, m + len); ctx.lineTo(m, m); ctx.lineTo(m + len, m);
    ctx.moveTo(W - m - len, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + len);
    ctx.moveTo(m, H - m - len); ctx.lineTo(m, H - m); ctx.lineTo(m + len, H - m);
    ctx.moveTo(W - m - len, H - m); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m, H - m - len);
    ctx.stroke();
  }

  function drawWall(ctx, w, isGhost = false) {
    ctx.save();
    if (isGhost) {
      ctx.globalAlpha = 0.32 + 0.2 * Math.sin(performance.now() * 0.012);
      ctx.fillStyle = 'rgba(255, 77, 109, 0.18)';
      ctx.strokeStyle = '#ff7096';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeRect(w.x, w.y, w.w, w.h);
      ctx.restore();
      return;
    }
    // Clean beveled cyber-glass barrier
    const grad = ctx.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
    grad.addColorStop(0, 'rgba(30, 16, 36, 0.88)');
    grad.addColorStop(1, 'rgba(54, 18, 38, 0.78)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(w.x, w.y, w.w, w.h, 5) : ctx.rect(w.x, w.y, w.w, w.h);
    ctx.fill();

    // Subtle inner stripe trim
    ctx.strokeStyle = 'rgba(255, 92, 138, 0.82)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 180, 200, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(w.x + 3, w.y + 3, Math.max(0, w.w - 6), Math.max(0, w.h - 6));
    ctx.restore();
  }

  function drawFood(ctx, f) {
    const col = f.isSuper ? '#ffd166' : '#4ff4ff';
    const sc = 1 + Math.sin(f.pulse) * 0.09;
    drawGlow(ctx, f.x, f.y, f.r * (f.isSuper ? 3.2 : 2.5), col, f.isSuper ? 0.55 : 0.38);

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.pulse * 0.35);
    const r = f.r * sc;

    // Faceted crystal diamond
    ctx.fillStyle = f.isSuper ? 'rgba(255, 209, 102, 0.34)' : 'rgba(79, 244, 255, 0.26)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(r * 0.95, 0);
    ctx.lineTo(0, r * 1.15);
    ctx.lineTo(-r * 0.95, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp bright center facet
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, f.isSuper ? 3.2 : 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHazard(ctx, h, showRays) {
    // Directional trajectory indicator for moving viruses
    if (showRays && h.moving) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 112, 166, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(h.x, h.y);
      ctx.lineTo(h.x + h.vx * 24, h.y + h.vy * 24);
      ctx.stroke();
      ctx.restore();
    }

    drawGlow(ctx, h.x, h.y, h.r * 2.4, '#ff3b6b', 0.42);
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.rot);

    if (h.moving) {
      // Sleek Tri-Blade Patrol Virus Drone
      ctx.fillStyle = 'rgba(255, 59, 107, 0.25)';
      ctx.strokeStyle = '#ff4d79';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rad = i % 2 === 0 ? h.r * 1.08 : h.r * 0.42;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
    } else {
      // Clean Octagonal Firewall Node
      ctx.fillStyle = 'rgba(40, 10, 22, 0.85)';
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = Math.cos(a) * h.r, py = Math.sin(a) * h.r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Inner warning ring + core
      ctx.strokeStyle = 'rgba(255, 130, 160, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, h.r * 0.55, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawDangerZone(ctx, z) {
    ctx.save();
    const p = Math.min(1, z.t / z.dur);
    ctx.fillStyle = `rgba(255, 42, 95, ${(0.06 + p * 0.2).toFixed(2)})`;
    ctx.strokeStyle = `rgba(255, 77, 109, ${(0.35 + p * 0.6).toFixed(2)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Expanding inner charge circle
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(z.x, z.y, z.r * p, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawTrail(ctx, c, bodyColor, tierIdx) {
    if (c.trail.length <= 1) return;
    for (let i = 1; i < c.trail.length; i++) {
      const t = i / c.trail.length;
      if (tierIdx >= 8 && !c.trail[i].dash) {
        const hue = (190 + i * 8 + c.tailPhase * 14) % 360;
        ctx.strokeStyle = `hsla(${hue}, 95%, 70%, ${(t * 0.52).toFixed(2)})`;
        ctx.lineWidth = t * 10;
      } else {
        ctx.strokeStyle = c.trail[i].dash ? '#ffd166' : bodyColor;
        ctx.globalAlpha = t * (c.trail[i].dash ? 0.72 : 0.34);
        ctx.lineWidth = t * (c.trail[i].dash ? 11 : 5 + Math.min(tierIdx, 6) * 0.9);
      }
      ctx.beginPath();
      ctx.moveTo(c.trail[i - 1].x, c.trail[i - 1].y);
      ctx.lineTo(c.trail[i].x, c.trail[i].y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawSegments(ctx, c, col, count, scaleStart = 0.78) {
    if (c.trail.length < 3) return;
    for (let s = count - 1; s >= 0; s--) {
      const idx = c.trail.length - 1 - (s + 1) * 3;
      if (idx < 0) continue;
      const pt = c.trail[idx];
      const segR = Math.max(4, c.r * (scaleStart - s * 0.095));
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.fillStyle = '#091422';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, segR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(0, 0, segR * 0.36, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  /**
   * 100-Stage Evolutionary Renderer (10 Major Forms x 10 Sub-Tiers)
   */
  function draw(ctx, c, tierIdx, bodyColor, opts = {}) {
    const { showCrown = false, showEnergyBar = false, shieldActive = false, level = (tierIdx * 10 + 1) } = opts;
    const majorIdx = Math.max(0, Math.min(9, Math.floor((level - 1) / 10)));
    const subTier = (level - 1) % 10; // 0..9 within each major form
    const growthScale = 0.78 + subTier * 0.012 + (level >= 100 ? 0.06 : 0);

    drawTrail(ctx, c, bodyColor, majorIdx);

    const col = c.dashTimer > 0 ? '#ffd166' : (c.mood < 0 ? '#ff4d6d' : (c.mood > 0 ? '#7cff8a' : bodyColor));
    const ph = c.tailPhase;

    // Soft halo behind creature (cached glow sprite!)
    drawGlow(ctx, c.x, c.y, c.r * (2.6 + majorIdx * 0.15 + subTier * 0.05), col, showCrown || level >= 100 ? 0.68 : 0.46);

    // Articulated body segments for Lv.51~60 Cyber Dragon (majorIdx 5) & Lv.71~80 Astral Leviathan (majorIdx 7)
    if (majorIdx === 5) drawSegments(ctx, c, col, 4, 0.76);
    if (majorIdx === 7) drawSegments(ctx, c, col, 6, 0.82);

    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.scale(growthScale, growthScale);

    // Sub-tier orbiting energy sparks (grows visibly from subTier 3..9!)
    if (subTier >= 3) {
      const sparkCount = subTier >= 8 ? 3 : (subTier >= 5 ? 2 : 1);
      const orbitR = c.r * 1.55;
      for (let k = 0; k < sparkCount; k++) {
        const a = ph * 0.55 + (k / sparkCount) * Math.PI * 2;
        ctx.fillStyle = level >= 100 ? '#ffd166' : col;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * orbitR, Math.sin(a) * orbitR, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (level >= 100) {
      // Lv.100 MAX Golden Singularity Halo
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, c.r * 2.15, 0, Math.PI * 2);
      ctx.stroke();
    }

    tierIdx = majorIdx;

    if (tierIdx === 0) {
      // Lv.1 원시 세포 (Proto Cell)
      ctx.fillStyle = 'rgba(79, 244, 255, 0.16)';
      ctx.strokeStyle = col; ctx.lineWidth = 2.1;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const wob = 1 + Math.sin(a * 3 + ph * 0.9) * 0.11 + Math.cos(a * 2 - ph * 0.6) * 0.07;
        const rx = Math.cos(a) * c.r * wob, ry = Math.sin(a) * c.r * 0.92 * wob;
        if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-c.r * 0.9, 0);
      ctx.quadraticCurveTo(-c.r * 1.5, Math.sin(ph) * 6, -c.r * 2.0, -Math.sin(ph) * 5);
      ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(5, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#061018'; ctx.beginPath(); ctx.arc(6, 0, 1.9, 0, Math.PI * 2); ctx.fill();

    } else if (tierIdx === 1) {
      // Lv.2 데이터 유충 (Data Larva)
      for (let i = 1; i <= 3; i++) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(-c.r * (0.9 + i * 0.5), Math.sin(ph - i * 0.9) * (3 + i * 1.8), Math.max(2, 5.2 - i), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = col; ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(c.r * 0.8, -5); ctx.quadraticCurveTo(c.r * 1.4, -10 + Math.sin(ph) * 2, c.r * 1.7, -8);
      ctx.moveTo(c.r * 0.8, 5);  ctx.quadraticCurveTo(c.r * 1.4, 10 - Math.sin(ph) * 2, c.r * 1.7, 8);
      ctx.stroke();
      ctx.fillStyle = '#081822'; ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(c.r * 1.25, 0);
      ctx.quadraticCurveTo(c.r * 0.5, -c.r * 0.95, -c.r * 1.0, 0);
      ctx.quadraticCurveTo(c.r * 0.5, c.r * 0.95, c.r * 1.25, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(c.r * 0.45, 0, 3.6, 5.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#061018'; ctx.beginPath(); ctx.arc(c.r * 0.55, 0, 2.1, 0, Math.PI * 2); ctx.fill();

    } else if (tierIdx === 2) {
      // Lv.3 신경 가오리 (Neuro Manta Ray)
      const flap = Math.sin(ph * 0.8) * 5;
      ctx.fillStyle = 'rgba(124, 255, 138, 0.14)'; ctx.strokeStyle = col; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(c.r * 1.35, 0);
      ctx.quadraticCurveTo(c.r * 0.5, -c.r * 1.2, -c.r * 0.5, -c.r * 1.85 + flap);
      ctx.quadraticCurveTo(-c.r * 0.7, -c.r * 0.6, -c.r * 1.1, 0);
      ctx.quadraticCurveTo(-c.r * 0.7, c.r * 0.6, -c.r * 0.5, c.r * 1.85 - flap);
      ctx.quadraticCurveTo(c.r * 0.5, c.r * 1.2, c.r * 1.35, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-c.r * 1.1, 0); ctx.quadraticCurveTo(-c.r * 1.9, Math.sin(ph) * 7, -c.r * 2.5, -Math.sin(ph) * 5); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(c.r * 0.55, -5, 3, 0, Math.PI * 2); ctx.arc(c.r * 0.55, 5, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#061018';
      ctx.beginPath(); ctx.arc(c.r * 0.65, -5, 1.4, 0, Math.PI * 2); ctx.arc(c.r * 0.65, 5, 1.4, 0, Math.PI * 2); ctx.fill();

    } else if (tierIdx === 3) {
      // Lv.4 사이버 해파리 (Cyber Medusae)
      ctx.strokeStyle = col; ctx.lineWidth = 1.6;
      for (let t = -1.5; t <= 1.5; t += 1) {
        const baseY = t * 5;
        ctx.beginPath();
        ctx.moveTo(-c.r * 0.5, baseY);
        ctx.quadraticCurveTo(-c.r * 1.4, baseY + Math.sin(ph + t) * 7, -c.r * 2.3, baseY - Math.sin(ph + t) * 5);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(112, 161, 255, 0.22)'; ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.arc(0, 0, c.r * 1.05, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.quadraticCurveTo(-c.r * 0.65, 0, Math.cos(-Math.PI * 0.55) * c.r * 1.05, Math.sin(-Math.PI * 0.55) * c.r * 1.05);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(c.r * 0.35, 0, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(c.r * 0.45, 0, 2.2, 0, Math.PI * 2); ctx.fill();

    } else if (tierIdx === 4) {
      // Lv.5 플라즈마 상어 (Plasma Shark)
      ctx.fillStyle = '#0a1626'; ctx.strokeStyle = col; ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(c.r * 1.6, 0);
      ctx.lineTo(c.r * 0.3, -c.r * 0.65);
      ctx.lineTo(-c.r * 0.35, -c.r * 1.65);
      ctx.lineTo(-c.r * 0.55, -c.r * 0.55);
      ctx.lineTo(-c.r * 1.45, -c.r * 0.25);
      ctx.lineTo(-c.r * 1.9, -c.r * 0.85 + Math.sin(ph) * 4);
      ctx.lineTo(-c.r * 1.55, 0);
      ctx.lineTo(-c.r * 1.9, c.r * 0.85 + Math.sin(ph) * 4);
      ctx.lineTo(-c.r * 1.45, c.r * 0.25);
      ctx.lineTo(-c.r * 0.55, c.r * 0.55);
      ctx.lineTo(-c.r * 0.35, c.r * 1.65);
      ctx.lineTo(c.r * 0.3, c.r * 0.65);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(c.r * 0.55, -5.5, 5, 2.5); ctx.fillRect(c.r * 0.55, 3, 5, 2.5);

    } else if (tierIdx === 5) {
      // Lv.6 사이버 드래곤 (Cyber Wyrm)
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(2, -c.r * 0.65); ctx.lineTo(-c.r * 1.15, -c.r * 1.35);
      ctx.moveTo(2, c.r * 0.65);  ctx.lineTo(-c.r * 1.15, c.r * 1.35);
      ctx.stroke();
      ctx.fillStyle = '#12101e'; ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(c.r * 1.55, 0); ctx.lineTo(c.r * 0.45, -c.r * 0.95);
      ctx.lineTo(-c.r * 0.85, -c.r * 0.7); ctx.lineTo(-c.r * 1.15, 0);
      ctx.lineTo(-c.r * 0.85, c.r * 0.7); ctx.lineTo(c.r * 0.45, c.r * 0.95);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(c.r * 0.35, -7); ctx.lineTo(c.r * 0.9, -4); ctx.lineTo(c.r * 0.45, -3); ctx.closePath();
      ctx.moveTo(c.r * 0.35, 7);  ctx.lineTo(c.r * 0.9, 4);  ctx.lineTo(c.r * 0.45, 3);  ctx.closePath();
      ctx.fill();

    } else if (tierIdx === 6) {
      // Lv.7 퀀텀 피닉스 (Quantum Phoenix)
      const flap = Math.sin(ph * 0.8) * 6;
      ctx.fillStyle = 'rgba(255, 165, 2, 0.24)'; ctx.strokeStyle = col; ctx.lineWidth = 2.1;
      // 3-feather swept solar wings
      for (let f = 0; f < 3; f++) {
        const ox = 4 - f * 5, wy = 24 + f * 4 - flap * (1 - f * 0.2);
        ctx.beginPath();
        ctx.moveTo(ox, -5); ctx.lineTo(ox - 12 - f * 3, -wy); ctx.lineTo(ox - 10, -7); ctx.closePath();
        ctx.moveTo(ox, 5);  ctx.lineTo(ox - 12 - f * 3, wy);  ctx.lineTo(ox - 10, 7);  ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#241208';
      ctx.beginPath();
      ctx.moveTo(c.r * 1.5, 0); ctx.lineTo(0, -c.r * 0.75); ctx.lineTo(-c.r * 1.4, 0); ctx.lineTo(0, c.r * 0.75);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff5cc'; ctx.beginPath(); ctx.arc(c.r * 0.45, 0, 4, 0, Math.PI * 2); ctx.fill();

    } else if (tierIdx === 7) {
      // Lv.8 아스트랄 리바이어던 (Astral Leviathan)
      ctx.save();
      ctx.rotate(ph * 0.35);
      ctx.strokeStyle = 'rgba(162, 155, 254, 0.85)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, c.r * 1.45, -0.8, 0.8);
      ctx.moveTo(Math.cos(Math.PI - 0.8) * c.r * 1.45, Math.sin(Math.PI - 0.8) * c.r * 1.45);
      ctx.arc(0, 0, c.r * 1.45, Math.PI - 0.8, Math.PI + 0.8);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#120d26'; ctx.strokeStyle = col; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(c.r * 1.65, 0); ctx.lineTo(c.r * 0.35, -c.r * 1.05);
      ctx.lineTo(-c.r * 0.9, -c.r * 0.8); ctx.lineTo(-c.r * 1.2, 0);
      ctx.lineTo(-c.r * 0.9, c.r * 0.8); ctx.lineTo(c.r * 0.35, c.r * 1.05);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4ff4ff';
      ctx.beginPath(); ctx.arc(c.r * 0.55, -5, 2.8, 0, Math.PI * 2); ctx.arc(c.r * 0.55, 5, 2.8, 0, Math.PI * 2); ctx.fill();

    } else if (tierIdx === 8) {
      // Lv.9 차원 수호자 (Dimension Seraph)
      const flap = Math.sin(ph * 0.7) * 5;
      ctx.fillStyle = 'rgba(255, 112, 230, 0.22)'; ctx.strokeStyle = col; ctx.lineWidth = 2;
      // 6 sacred wings
      for (let w = 0; w < 3; w++) {
        const yOff = 22 + w * 6 - flap * 0.6;
        const xOff = 4 - w * 8;
        ctx.beginPath();
        ctx.moveTo(xOff, -5); ctx.lineTo(xOff - 10, -yOff); ctx.lineTo(xOff - 16, -8); ctx.closePath();
        ctx.moveTo(xOff, 5);  ctx.lineTo(xOff - 10, yOff);  ctx.lineTo(xOff - 16, 8);  ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      // Double counter-rotating rings
      ctx.save(); ctx.rotate(ph * 0.4);
      ctx.strokeStyle = '#4ff4ff'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(0, 0, c.r * 1.45, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.rotate(-ph * 0.3);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.arc(0, 0, c.r * 1.75, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(c.r * 1.35, 0); ctx.lineTo(0, -c.r * 0.9); ctx.lineTo(-c.r * 1.1, 0); ctx.lineTo(0, c.r * 0.9);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#090616'; ctx.beginPath(); ctx.arc(3, 0, 4.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4ff4ff'; ctx.beginPath(); ctx.arc(4.2, 0, 2.2, 0, Math.PI * 2); ctx.fill();

    } else {
      // Lv.10 오메가 특이점 (Omega Singularity)
      ctx.save();
      ctx.rotate(ph * 0.45);
      // 6 rotating prism petals
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const hue = (k * 60 + ph * 20) % 360;
        ctx.fillStyle = `hsla(${hue}, 95%, 65%, 0.25)`;
        ctx.strokeStyle = `hsl(${hue}, 95%, 72%)`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * c.r * 0.85, Math.sin(a) * c.r * 0.85);
        ctx.lineTo(Math.cos(a - 0.24) * c.r * 1.85, Math.sin(a - 0.24) * c.r * 1.85);
        ctx.lineTo(Math.cos(a) * c.r * 2.15, Math.sin(a) * c.r * 2.15);
        ctx.lineTo(Math.cos(a + 0.24) * c.r * 1.85, Math.sin(a + 0.24) * c.r * 1.85);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();

      // 4 orbiting starlight satellites
      ctx.save();
      ctx.rotate(-ph * 0.6);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, c.r * 1.65, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        ctx.fillStyle = k % 2 ? '#ffd166' : '#4ff4ff';
        ctx.beginPath(); ctx.arc(Math.cos(a) * c.r * 1.65, Math.sin(a) * c.r * 1.65, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // Event-horizon obsidian core with bright white accretion rim
      ctx.fillStyle = '#04040a';
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(0, 0, c.r * 0.92, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4ff4ff';
      ctx.beginPath(); ctx.arc(c.r * 0.32, 0, 3.4, 0, Math.PI * 2); ctx.fill();
    }

    if (shieldActive) {
      ctx.strokeStyle = 'rgba(79, 244, 255, 0.85)';
      ctx.fillStyle = 'rgba(79, 244, 255, 0.10)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, c.r * 1.7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();

    if (showCrown) {
      ctx.save(); ctx.font = '14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('👑', c.x, c.y - c.r - 12); ctx.restore();
    }
    if (showEnergyBar) {
      const bw = 28, bh = 3.5;
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(c.x - bw / 2, c.y + c.r + 9, bw, bh);
      ctx.fillStyle = c.energy > 35 ? '#7cff8a' : '#ff4d6d';
      ctx.fillRect(c.x - bw / 2, c.y + c.r + 9, bw * Math.max(0, Math.min(1, c.energy / 100)), bh);
    }
  }

  function drawBoss(ctx, boss) {
    if (!boss || boss.hp <= 0) return;
    drawGlow(ctx, boss.x, boss.y, boss.r * 2.5, '#ff2a5f', 0.55);
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.rotate(boss.rot);

    ctx.fillStyle = 'rgba(255, 42, 95, 0.22)';
    ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = i % 2 === 0 ? boss.r : boss.r * 0.74;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = boss.hitFlash > 0 ? '#ffffff' : '#240712';
    ctx.beginPath(); ctx.arc(0, 0, boss.r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ff4d6d'; ctx.beginPath(); ctx.arc(0, 0, boss.r * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const bw = 90, bh = 7, bx = boss.x - bw / 2, by = boss.y - boss.r - 18;
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#ff4d6d'; ctx.fillRect(bx, by, bw * Math.max(0, boss.hp / boss.maxHp), bh);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, bh);
  }

  return { drawBackdrop, drawWall, drawFood, drawHazard, drawDangerZone, draw, drawBoss };
})();
