// ============================================================
//  NEURO-PET v2 UI: Brain Visualizer, Skills, Survival & Evo Lab
// ============================================================
(() => {
  const $ = id => document.getElementById(id);

  const arenaCanvas = $('arena');
  const arenaCtx = arenaCanvas.getContext('2d');
  const netCanvas = $('netCanvas');
  const netCtx = netCanvas.getContext('2d');
  const chartCanvas = $('chartCanvas');
  const chartCtx = chartCanvas.getContext('2d');

  const unlockAudio = () => Sound.init();
  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });

  // ---------- Toast ----------
  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  // ---------- Stage Bar & Mode HUDs ----------
  function renderStages() {
    const bar = $('stageBar');
    bar.innerHTML = '';
    for (const s of STAGES) {
      const btn = document.createElement('button');
      btn.className = 'stage-btn' + (Sim.state.stageId === s.id ? ' active' : '');
      const cleared = Sim.state.clearedStages[s.id] ? '<span class="cleared">✓</span>' : '';
      const lbl = I18N.t('st_' + s.id) !== ('st_' + s.id) ? I18N.t('st_' + s.id) : s.name;
      btn.innerHTML = `<span>${lbl}</span>${cleared}`;
      btn.onclick = () => {
        Sound.click();
        $('challengeModal').classList.add('hidden');
        $('relicModal').classList.add('hidden');
        Sim.loadStage(s.id);
        renderStages();
      };
      bar.appendChild(btn);
    }
    const cur = Sim.getStage();
    const descKey = 'st_' + cur.id + '_d';
    $('stageDesc').textContent = I18N.t(descKey) !== descKey ? I18N.t(descKey) : cur.desc;
    $('challengeHud').classList.toggle('hidden', cur.mode !== 'challenge');
    $('towerHud').classList.toggle('hidden', cur.mode !== 'tower');
    $('roguelikeHud').classList.toggle('hidden', cur.mode !== 'roguelike');
    $('survivalHud').classList.toggle('hidden', cur.mode !== 'survival');
    $('evoHud').classList.toggle('hidden', cur.mode !== 'evo_lab');
    $('towerModal').classList.add('hidden');
    $('courseGroup').classList.toggle('hidden', cur.mode !== 'sandbox');
    $('toolGroup').classList.toggle('hidden', cur.mode !== 'sandbox');
    const lockCtrl = cur.mode === 'evo_lab' || Sim.isPureTower();
    $('btnPraise').disabled = lockCtrl;
    $('btnScold').disabled = lockCtrl;
  }

  // ---------- Sidebar Tabs, Raising & Skills ----------
  document.querySelectorAll('.side-tab').forEach(tab => {
    tab.onclick = () => {
      Sound.click();
      const target = tab.dataset.tab;
      document.querySelectorAll('.side-tab').forEach(t => t.classList.toggle('active', t === tab));
      $('tabBrain').classList.toggle('hidden', target !== 'brain');
      $('tabRaising').classList.toggle('hidden', target !== 'raising');
      $('tabSkills').classList.toggle('hidden', target !== 'skills');
      if (target === 'skills') renderSkills();
      if (target === 'raising') renderRaising();
    };
  });

  $('inpPetName').addEventListener('change', e => {
    Sim.setPetName(e.target.value);
    toast(`AI 이름이 [${Sim.state.petName}]로 변경되었어요!`);
  });

  function renderRaising() {
    const st = Sim.state;
    if (document.activeElement !== $('inpPetName')) $('inpPetName').value = st.petName || 'NEURO-01';

    const { iq, grade, avoidance } = Sim.computeIQ();
    $('iqVal').textContent = iq;
    $('iqGrade').textContent = grade;
    $('iqAvoid').textContent = avoidance + '%';

    // Personality buttons
    const pg = $('persGrid');
    pg.innerHTML = '';
    for (const p of PERSONALITIES) {
      const btn = document.createElement('button');
      btn.className = 'pers-btn' + (st.personality === p.id ? ' active' : '');
      btn.textContent = p.name;
      btn.onclick = () => {
        Sound.click();
        Sim.setPersonality(p.id);
        renderRaising();
        toast(`훈련 성향 변경: ${p.name}`);
      };
      pg.appendChild(btn);
    }
    $('persDesc').textContent = Sim.getPersonality().desc;

    // Training Missions
    const ml = $('missionList');
    ml.innerHTML = '';
    for (const m of st.missions) {
      const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
      const div = document.createElement('div');
      div.className = 'mission-item';
      div.innerHTML = `
        <div class="mi-top"><span>${m.label}</span><span class="mi-rew">+${m.reward} NP</span></div>
        <div class="mi-bar"><span style="width:${pct}%"></span></div>
        <div class="mi-prog">${Math.min(m.progress, m.target)} / ${m.target}</div>
      `;
      ml.appendChild(div);
    }

    // Achievements / Badges
    const bg = $('badgeGrid');
    bg.innerHTML = '';
    let got = 0;
    for (const a of ACHIEVEMENTS) {
      const on = !!st.achievements[a.id];
      if (on) got++;
      const div = document.createElement('div');
      div.className = 'badge-item' + (on ? ' on' : '');
      div.title = `${a.name}: ${a.desc} (보상 +${a.np} NP)`;
      div.innerHTML = `<div class="bi-ico">${a.icon}</div><div class="bi-name">${a.name}</div>`;
      bg.appendChild(div);
    }
    $('badgeCount').textContent = `${got}/${ACHIEVEMENTS.length}`;
  }

  function renderSkills() {
    const list = $('skillList');
    list.innerHTML = '';
    let anyAffordable = false;

    for (const sk of SKILLS) {
      const lv = Sim.state.skills[sk.id] || 0;
      const maxed = lv >= sk.max;
      const cost = maxed ? 0 : sk.costs[lv];
      const canBuy = !maxed && Sim.state.np >= cost;
      if (canBuy) anyAffordable = true;

      let pips = '';
      for (let i = 0; i < sk.max; i++) pips += `<span class="sk-pip ${i < lv ? 'on' : ''}"></span>`;

      const item = document.createElement('div');
      item.className = 'skill-item';
      item.innerHTML = `
        <div class="sk-top">
          <div class="sk-title"><span>${sk.icon}</span><span>${sk.name}</span></div>
          <span class="sk-lv">Lv.${lv}/${sk.max}</span>
        </div>
        <div class="sk-desc">${sk.desc}</div>
        <div class="sk-bot">
          <div class="sk-pips">${pips}</div>
          <button class="sk-buy ${maxed ? 'maxed' : ''}" ${maxed || !canBuy ? 'disabled' : ''}>
            ${maxed ? 'MAX' : `✦ ${cost} NP`}
          </button>
        </div>
      `;
      const btn = item.querySelector('.sk-buy');
      if (!maxed) {
        btn.onclick = () => {
          if (Sim.buySkill(sk.id)) {
            toast(`${sk.icon} ${sk.name} Lv.${lv + 1} 강화 완료!`);
            renderSkills();
          }
        };
      }
      list.appendChild(item);
    }

    $('skillDot').classList.toggle('show', anyAffordable);
    $('mNp2').textContent = Sim.state.np.toLocaleString('en-US');
  }

  // ---------- Q-value Bars (6 actions) ----------
  const qBarsEl = $('qBars');
  ACTION_NAMES.forEach((name, i) => {
    const d = document.createElement('div');
    d.className = 'q-bar';
    d.id = 'qbar-' + i;
    d.innerHTML = `<div class="q-name">${name}</div><div class="q-val">0.00</div>`;
    qBarsEl.appendChild(d);
  });

  // ---------- Arena Pointer Interaction ----------
  function canvasCoords(e) {
    const r = arenaCanvas.getBoundingClientRect();
    return [
      ((e.clientX - r.left) / r.width) * Sim.WORLD_W,
      ((e.clientY - r.top) / r.height) * Sim.WORLD_H,
    ];
  }
  arenaCanvas.addEventListener('pointerdown', e => {
    const [wx, wy] = canvasCoords(e);
    Sim.handleArenaClick(wx, wy, e.button === 2);
  });
  arenaCanvas.addEventListener('contextmenu', e => e.preventDefault());

  // ---------- Controls & Hotkeys ----------
  $('btnPraise').onclick = () => Sim.praise();
  $('btnScold').onclick = () => Sim.scold();
  $('btnSnack').onclick = () => Sim.dropGoldenSnack();

  function togglePanel() {
    Sound.click();
    const wide = $('workspace').classList.toggle('wide-arena');
    $('btnTogglePanel').textContent = wide ? '🧠 패널 보기' : '🧠 패널 숨기기';
  }
  function toggleFullscreen() {
    Sound.click();
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  }
  $('btnTogglePanel').onclick = togglePanel;
  $('btnFullscreen').onclick = toggleFullscreen;
  document.addEventListener('fullscreenchange', () => {
    $('btnFullscreen').textContent = document.fullscreenElement ? '✕ 전체화면 종료' : '⛶ 전체화면';
  });

  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === 'q') Sim.praise();
    else if (k === 'e') Sim.scold();
    else if (k === 'r') Sim.dropGoldenSnack();
    else if (k === 'f') toggleFullscreen();
    else if (e.key === 'Tab') { e.preventDefault(); togglePanel(); }
    else if (k === ' ') { e.preventDefault(); setSpeed(Sim.state.speed === 0 ? 1 : 0); }
  });

  $('toolGroup').querySelectorAll('button').forEach(btn => {
    btn.onclick = () => {
      Sound.click();
      Sim.state.tool = btn.dataset.tool;
      $('toolGroup').querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
    };
  });

  function setSpeed(spd) {
    Sim.state.speed = spd;
    $('speedGroup').querySelectorAll('button').forEach(b => b.classList.toggle('active', +b.dataset.speed === spd));
  }
  $('speedGroup').querySelectorAll('button').forEach(btn => {
    btn.onclick = () => { Sound.click(); setSpeed(+btn.dataset.speed); };
  });

  $('chkRays').onchange = e => { Sim.state.showRays = e.target.checked; };

  $('chkAutoEps').onchange = e => {
    const auto = e.target.checked;
    $('rngEps').disabled = auto;
    Sim.agent.manualEpsilon = auto ? null : +$('rngEps').value / 100;
  };
  $('rngEps').oninput = e => {
    Sim.agent.manualEpsilon = +e.target.value / 100;
    $('mEps').textContent = e.target.value + '%';
  };

  // Evolution Lab buttons
  $('btnAdoptChamp').onclick = () => {
    if (Sim.adoptChampionBrain()) {
      toast('👑 1등 생명체의 신경망을 메인 펫으로 이식했어요!');
    }
  };
  $('btnNextGen').onclick = () => {
    Sound.click();
    Sim.nextEvoGeneration();
  };

  // Course Share buttons
  $('btnCourseCopy').onclick = async () => {
    Sound.click();
    const code = Sim.exportCourseCode();
    try {
      await navigator.clipboard.writeText(code);
      toast('📋 코스 코드가 클립보드에 복사되었어요!');
    } catch (e) {
      prompt('아래 코스 코드를 복사해서 공유하세요:', code);
    }
  };
  $('btnCourseLoad').onclick = () => {
    Sound.click();
    const code = prompt('공유 받은 코스 코드(NP1-...)를 붙여넣으세요:');
    if (!code) return;
    if (Sim.importCourseCode(code)) {
      renderStages();
      toast('📥 커스텀 코스를 불러왔어요!');
    } else {
      toast('올바른 코스 코드가 아니에요.');
    }
  };

  // Topbar actions
  $('btnMute').onclick = () => {
    Sound.init();
    Sound.setMuted(!Sound.muted);
    $('btnMute').textContent = Sound.muted ? '🔇 음소거' : '🔊 소리';
  };
  $('btnExport').onclick = () => {
    Sound.click();
    const blob = new Blob([JSON.stringify(Sim.exportData())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `neuro-pet-v11-lv${Sim.state.evoLevel}.json`;
    a.click(); URL.revokeObjectURL(url);
    toast(`💾 Lv.${Sim.state.evoLevel} 뇌 & 성장 기록을 백업했어요!`);
  };
  $('fileImport').onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const res = Sim.importData(JSON.parse(reader.result));
        if (res && res.ok) {
          renderStages(); renderSkills(); renderRaising(); syncHud();
          toast(res.weightsLoaded
            ? `📂 Lv.${Sim.state.evoLevel} 뇌 가중치 + 성장 기록을 완벽 복원했어요!`
            : `📂 Lv.${Sim.state.evoLevel} 성장 기록·스킬을 복원했어요! (새 10배 뇌는 새로 학습합니다)`);
        } else toast('올바른 백업 파일이 아니에요.');
      } catch (err) { toast('파일을 읽지 못했어요.'); }
      e.target.value = '';
    };
    reader.readAsText(file);
  };
  $('btnReset').onclick = () => {
    if (!confirm('AI의 신경망과 스킬을 처음 상태로 초기화할까요?')) return;
    Sound.click();
    Sim.resetBrain();
    $('challengeModal').classList.add('hidden');
    renderStages(); renderSkills();
    toast('뇌가 초기화되었어요. 처음부터 다시 배웁니다!');
  };

  $('cmRetry').onclick = () => { Sound.click(); $('challengeModal').classList.add('hidden'); Sim.loadStage(Sim.state.stageId); };
  $('cmSandbox').onclick = () => { Sound.click(); $('challengeModal').classList.add('hidden'); Sim.loadStage('sandbox'); renderStages(); };

  Sim.on('challengeEnd', ({ passed, reason, stage }) => {
    $('cmTitle').textContent = passed ? `🎉 ${stage.name} 통과!` : `시험 실패 (${reason})`;
    $('cmTitle').className = 'cm-title' + (passed ? '' : ' fail');
    $('cmSub').textContent = passed
      ? 'AI가 목표를 스스로 달성했어요! 보상으로 +15 NP를 얻었습니다.'
      : '자유 훈련장이나 진화 실험실에서 조금 더 학습시킨 뒤 다시 도전해 보세요.';
    $('challengeModal').classList.remove('hidden');
    renderStages(); renderSkills();
  });

  Sim.on('roguelikeRelic', ({ floor, rewardNp, choices }) => {
    $('relicTitle').textContent = `⚔ ${floor}F 돌파! (+${rewardNp} NP)`;
    $('relicSub').textContent = `${floor + 1}F로 내려가기 전에 AI에 장착할 유물 1개를 선택하세요.`;
    const grid = $('relicGrid');
    grid.innerHTML = '';
    for (const rel of choices) {
      const card = document.createElement('div');
      card.className = 'relic-card';
      card.innerHTML = `<div class="rc-icon">${rel.icon}</div><div class="rc-name">${rel.name}</div><div class="rc-desc">${rel.desc}</div>`;
      card.onclick = () => {
        $('relicModal').classList.add('hidden');
        Sim.pickRelic(rel.id);
        toast(`${rel.icon} [${rel.name}] 장착! ${floor + 1}F 진입!`);
      };
      grid.appendChild(card);
    }
    $('relicModal').classList.remove('hidden');
  });

  Sim.on('roguelikeEnd', ({ reason, floor, runNp, relics }) => {
    $('relicModal').classList.add('hidden');
    $('cmTitle').textContent = `⚔ 던전 종료 (${floor}F 도달)`;
    $('cmTitle').className = 'cm-title fail';
    $('cmSub').textContent = `${reason} · 수집 유물 ${relics}개 · 이번 런 획득 +${runNp} NP (최고 기록: ${Sim.state.rogue.bestFloor}F)`;
    $('challengeModal').classList.remove('hidden');
    renderSkills();
  });

  Sim.on('survivalEnd', ({ time, wave, score, bestTime, bestWave }) => {
    $('cmTitle').textContent = `🔥 서바이벌 종료 — WAVE ${wave}`;
    $('cmTitle').className = 'cm-title fail';
    $('cmSub').textContent = `생존 ${time.toFixed(1)}초 · 점수 ${score}점 (최고 기록: ${bestTime.toFixed(1)}초 / WAVE ${bestWave})`;
    $('challengeModal').classList.remove('hidden');
    renderSkills();
  });

  Sim.on('evolved', tier => toast(`✨ 형태 진화! ${tier.name} 단계에 도달했어요!`));
  Sim.on('history', drawChart);
  Sim.on('skills', renderSkills);

  // ---------- Live Neural Network Visualizer (18 -> 28 -> 20 -> 6) ----------
  function drawNetwork() {
    const W = netCanvas.width, H = netCanvas.height;
    netCtx.clearRect(0, 0, W, H);
    netCtx.fillStyle = '#060a12';
    netCtx.fillRect(0, 0, W, H);

    const net = Sim.agent.net;
    const sizes = net.sizes; // [44, 160, 144, 64, 7(V+6A)]
    const displaySizes = sizes.map((n, l) => l === sizes.length - 1 ? net.numActions : n);
    const padX = 34, padY = 10;
    const layerX = displaySizes.map((_, l) => padX + (l / (displaySizes.length - 1)) * (W - padX * 2));

    // Sample up to 24 representative neurons per huge hidden layer so 40k-param net renders in <0.4ms
    const sampledIdx = displaySizes.map((n, l) => {
      const cap = (l === 0) ? 44 : (l === displaySizes.length - 1 ? n : 24);
      const count = Math.min(n, cap);
      const arr = [];
      for (let i = 0; i < count; i++) arr.push(Math.floor((i * n) / count));
      return arr;
    });

    const pos = sampledIdx.map((idxs, l) => {
      const arr = [];
      const usableH = H - padY * 2;
      const m = idxs.length;
      for (let i = 0; i < m; i++) arr.push({ x: layerX[l], y: m === 1 ? H / 2 : padY + (i / (m - 1)) * usableH });
      return arr;
    });

    // Divider between Current frame (0..19) and Memory frame (20..39)
    netCtx.strokeStyle = 'rgba(255, 209, 102, 0.25)';
    netCtx.setLineDash([2, 3]);
    netCtx.beginPath(); netCtx.moveTo(2, H / 2); netCtx.lineTo(layerX[0] + 10, H / 2); netCtx.stroke();
    netCtx.setLineDash([]);

    // Draw strongest sampled synapses
    for (let l = 0; l < net.layers.length; l++) {
      const L = net.layers[l];
      const sIdxs = sampledIdx[l], dIdxs = sampledIdx[l + 1];
      const srcPos = pos[l], dstPos = pos[l + 1];
      const srcAct = net.lastActs[l];
      const thresh = l === 0 ? 0.22 : 0.16;
      const isDuelingLast = net.dueling && l === net.layers.length - 1;
      for (let oi = 0; oi < dIdxs.length; oi++) {
        const o = isDuelingLast ? dIdxs[oi] + 1 : dIdxs[oi], row = o * L.inN;
        for (let ii = 0; ii < sIdxs.length; ii++) {
          const i = sIdxs[ii];
          const w = L.w[row + i], aw = Math.abs(w);
          if (aw < thresh) continue;
          const actBoost = Math.min(1, Math.abs(srcAct[i]) * 0.8 + 0.2);
          const alpha = Math.min(0.45, (aw - thresh + 0.05) * 0.55) * actBoost;
          netCtx.strokeStyle = w > 0 ? `rgba(79, 244, 255, ${alpha.toFixed(2)})` : `rgba(255, 77, 109, ${alpha.toFixed(2)})`;
          netCtx.lineWidth = Math.min(1.6, aw * 1.1);
          netCtx.beginPath();
          netCtx.moveTo(srcPos[ii].x, srcPos[ii].y);
          netCtx.lineTo(dstPos[oi].x, dstPos[oi].y);
          netCtx.stroke();
        }
      }
    }

    // Draw neurons
    const limit = Sim.allowedActions();
    for (let l = 0; l < sampledIdx.length; l++) {
      const acts = net.lastActs[l];
      const isOut = l === sampledIdx.length - 1;
      const idxs = sampledIdx[l];
      for (let ii = 0; ii < idxs.length; ii++) {
        const i = idxs[ii];
        const { x, y } = pos[l][ii];
        const v = acts[i];
        const r = isOut ? 5 : (l === 0 ? 2.0 : 2.5);
        let col = '#1b2838';
        if (l === 0) {
          const k = i % 20;
          const dim = i >= 20 ? 0.65 : 1.0;
          if (k < 7) col = v > 0.04 ? `rgba(79, 244, 255, ${Math.min(1, (0.3 + v) * dim)})` : '#162433';
          else if (k < 14) col = v > 0.04 ? `rgba(255, 77, 109, ${Math.min(1, (0.3 + v) * dim)})` : '#261822';
          else if (k < 16) col = v >= 0 ? `rgba(255, 209, 102, ${Math.min(1, (0.3 + v) * dim)})` : `rgba(179, 136, 255, ${Math.min(1, (0.3 - v) * dim)})`;
          else if (k < 18) col = Math.abs(v) > 0.05 ? `rgba(255, 112, 166, ${Math.min(1, (0.35 + Math.abs(v)) * dim)})` : '#2b1a28';
          else col = Math.abs(v) > 0.05 ? `rgba(124, 255, 138, ${Math.min(1, (0.4 + Math.abs(v)) * dim)})` : '#162b1c';
        } else if (isOut) {
          col = i >= limit ? '#161b24' : (i === Sim.agent.lastAction ? '#7cff8a' : '#233447');
        } else {
          col = v > 0.05 ? `rgba(79, 244, 255, ${Math.min(1, 0.2 + v * 0.6)})` : '#141e2e';
        }
        netCtx.fillStyle = col;
        netCtx.beginPath(); netCtx.arc(x, y, r, 0, Math.PI * 2); netCtx.fill();
        if (isOut && i === Sim.agent.lastAction) {
          netCtx.strokeStyle = '#ffffff'; netCtx.lineWidth = 1.4; netCtx.stroke();
        }
      }
    }

    netCtx.fillStyle = 'rgba(79, 244, 255, 0.72)';
    netCtx.font = '9.5px "JetBrains Mono", monospace';
    netCtx.fillText('현재', 3, 52);
    netCtx.fillStyle = 'rgba(124, 255, 138, 0.72)';
    netCtx.fillText('궤적', 3, 98);
    netCtx.fillStyle = 'rgba(255, 209, 102, 0.72)';
    netCtx.fillText('기억', 3, 158);

    const q = Sim.agent.lastQ;
    for (let i = 0; i < q.length; i++) {
      const el = $('qbar-' + i);
      const locked = i >= limit;
      el.classList.toggle('locked', locked);
      el.classList.toggle('best', !locked && i === Sim.agent.lastAction);
      el.querySelector('.q-val').textContent = locked ? '🔒' : ((q[i] >= 0 ? '+' : '') + q[i].toFixed(1));
    }
  }

  // ---------- Learning Curve ----------
  function drawChart() {
    const W = chartCanvas.width, H = chartCanvas.height;
    chartCtx.clearRect(0, 0, W, H);
    chartCtx.fillStyle = '#060a12';
    chartCtx.fillRect(0, 0, W, H);

    const hist = Sim.state.history;
    if (hist.length < 2) {
      chartCtx.fillStyle = 'rgba(123, 147, 168, 0.6)';
      chartCtx.font = '12px "Noto Sans KR", sans-serif';
      chartCtx.textAlign = 'center';
      chartCtx.fillText('3초마다 학습 성과가 그래프로 기록됩니다…', W / 2, H / 2 + 4);
      return;
    }

    const pad = 14;
    const rewards = hist.map(h => h.reward);
    const minR = Math.min(-1, ...rewards), maxR = Math.max(2, ...rewards);
    const range = maxR - minR || 1;
    const toY = v => H - pad - ((v - minR) / range) * (H - pad * 2);

    const zy = toY(0);
    chartCtx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    chartCtx.setLineDash([4, 4]);
    chartCtx.beginPath(); chartCtx.moveTo(pad, zy); chartCtx.lineTo(W - pad, zy); chartCtx.stroke();
    chartCtx.setLineDash([]);

    const bw = (W - pad * 2) / Math.max(1, hist.length - 1);
    for (let i = 0; i < hist.length; i++) {
      const x = pad + i * bw;
      const eh = Math.min(H - pad * 2, hist[i].eats * 11);
      chartCtx.fillStyle = 'rgba(124, 255, 138, 0.18)';
      chartCtx.fillRect(x - 2, H - pad - eh, 4, eh);
    }

    chartCtx.strokeStyle = '#4ff4ff'; chartCtx.lineWidth = 2;
    chartCtx.beginPath();
    for (let i = 0; i < hist.length; i++) {
      const x = pad + (i / (hist.length - 1)) * (W - pad * 2);
      const y = toY(hist[i].reward);
      if (i === 0) chartCtx.moveTo(x, y); else chartCtx.lineTo(x, y);
    }
    chartCtx.stroke();

    const last = hist[hist.length - 1];
    $('chartSummary').textContent = `최근 보상 ${last.reward >= 0 ? '+' : ''}${last.reward}/초 · 먹이 ${last.eats}개`;
  }

  // ---------- HUD Sync ----------
  let lastNp = -1;
  function syncHud() {
    const st = Sim.state;
    const ag = Sim.agent;
    const info = getEvoInfo(st.evoLevel);
    const evoEl = $('evoBadge');
    evoEl.textContent = `Lv.${st.evoLevel} ${I18N.t('evo_' + info.majorIdx)}`;
    evoEl.style.color = info.color;
    evoEl.style.borderColor = info.color;

    const prog = Sim.evoProgress();
    $('evoProgFill').style.width = prog.pct + '%';
    $('evoProgTxt').textContent = prog.pct >= 100 ? 'Lv.100 MAX' : `${prog.cur}/${prog.target}`;

    $('mNp').textContent = st.np.toLocaleString('en-US');
    if ($('mNp2')) $('mNp2').textContent = st.np.toLocaleString('en-US');
    if (st.np !== lastNp) {
      lastNp = st.np;
      const canBuy = SKILLS.some(sk => {
        const lv = st.skills[sk.id] || 0;
        return lv < sk.max && st.np >= sk.costs[lv];
      });
      $('skillDot').classList.toggle('show', canBuy);
      if (!$('tabSkills').classList.contains('hidden')) renderSkills();
    }

    $('mTrain').textContent = ag.trainSteps.toLocaleString('en-US');
    $('mEats').textContent = st.totalEats.toLocaleString('en-US');
    $('mHits').textContent = st.totalHits.toLocaleString('en-US');
    $('mLoss').textContent = ag.lastLoss.toFixed(2);

    const epsPct = Math.round(ag.currentEpsilon * 100);
    $('mEps').textContent = epsPct + '%';
    if (ag.manualEpsilon === null) $('rngEps').value = epsPct;

    const badge = $('modeBadge');
    if (ag.wasExplore) { badge.textContent = I18N.t('modeExplore'); badge.classList.remove('exploit'); }
    else { badge.textContent = I18N.t('modeExploit'); badge.classList.add('exploit'); }

    const tierKey = fl => fl >= 86 ? 'tier_gm' : fl >= 71 ? 'tier_m' : fl >= 51 ? 'tier_d' : fl >= 36 ? 'tier_p' : fl >= 21 ? 'tier_g' : fl >= 11 ? 'tier_s' : 'tier_b';

    const stage = Sim.getStage();
    if (stage.mode === 'challenge') {
      $('chTime').textContent = st.challenge.timeLeft.toFixed(1) + 's';
      $('chEats').textContent = `${st.challenge.eats}/${stage.goalEats}`;
      $('chHits').textContent = `${st.challenge.hits}/${stage.maxHits}`;
    } else if (stage.mode === 'tower') {
      const tw = st.tower;
      const tier = Sim.getTowerTier(tw.floor);
      $('twFloor').textContent = (tw.drill ? `🏋️ ${tw.floor}F` : `🗼 ${tw.floor}F`) + (st.boss ? ' BOSS' : '');
      $('twTier').textContent = tw.drill ? I18N.t('liveTrainOn') : `${tier.icon} ${I18N.t(tierKey(tw.floor))}`;
      $('twTier').style.color = tw.drill ? '#7cff8a' : tier.color;
      $('twHearts').textContent = tw.drill ? I18N.t('infHp') : ('❤'.repeat(Math.max(0, tw.hp)) + '🖤'.repeat(Math.max(0, tw.maxHp - tw.hp)));
      $('twGoal').textContent = st.boss ? `BOSS ${st.boss.hp}/${st.boss.maxHp}` : `${tw.eats}/${tw.goal}`;
      $('twTimeWrap').classList.toggle('hidden', tw.drill);
      $('twTime').textContent = tw.timeLeft.toFixed(1) + 's';
      $('twMods').textContent = st.activeMods.length
        ? st.activeMods.map(id => `${Sim.STAGE_MODIFIERS[id].icon} ${I18N.t('mod_' + id)}`).join(' · ')
        : I18N.t('pureVerify');
      $('twBest').textContent = Math.max(tw.bestFloor, tw.drill ? 0 : tw.floor) + 'F';
      $('btnTowerRetryFromDrill').classList.toggle('hidden', !tw.drill);
      const lockCtrl = Sim.isPureTower();
      $('btnPraise').disabled = lockCtrl;
      $('btnScold').disabled = lockCtrl;
    } else if (stage.mode === 'roguelike') {
      const rg = st.rogue;
      $('rgFloor').textContent = rg.floor + 'F' + (st.boss ? ' BOSS' : '');
      const hearts = '❤'.repeat(Math.max(0, rg.hp)) + '🖤'.repeat(Math.max(0, rg.maxHp - rg.hp)) + (rg.shield > 0 ? ` 🛡×${rg.shield}` : '');
      $('rgHearts').textContent = hearts;
      $('rgGoal').textContent = st.boss ? `BOSS ${st.boss.hp}/${st.boss.maxHp}` : `${rg.eats}/${rg.goal}`;
      $('rgTime').textContent = rg.timeLeft.toFixed(1) + 's';
      $('rgBest').textContent = Math.max(rg.bestFloor, rg.floor) + 'F';
      const relicSig = rg.relics.join(',');
      if (relicSig !== lastRelicSig) {
        lastRelicSig = relicSig;
        const counts = new Map();
        for (const id of rg.relics) counts.set(id, (counts.get(id) || 0) + 1);
        let html = '';
        for (const [id, cnt] of counts.entries()) {
          const def = ROGUELIKE_RELICS.find(r => r.id === id);
          if (!def) continue;
          html += `<span class="relic-chip" title="${def.name} ×${cnt} — ${def.desc}">${def.icon}<span class="rc-cnt">×${cnt}</span></span>`;
        }
        $('rgRelics').innerHTML = html;
      }
    } else if (stage.mode === 'survival') {
      const ePct = Math.round(st.creature.energy);
      $('survWave').textContent = `WAVE ${st.surv.wave}`;
      $('survEnergy').textContent = ePct + '%';
      $('survEnergyBar').style.width = ePct + '%';
      $('survEnergyBar').style.background = ePct > 30 ? 'linear-gradient(90deg,#4ff4ff,#7cff8a)' : '#ff4d6d';
      $('survTime').textContent = st.surv.time.toFixed(1) + 's';
      $('survMod').textContent = st.activeMods.length
        ? st.activeMods.map(id => `${Sim.STAGE_MODIFIERS[id].icon} ${I18N.t('mod_' + id)}`).join(' ')
        : '';
      $('survScore').textContent = st.surv.score.toLocaleString('en-US');
      $('survBest').textContent = `${st.surv.bestTime.toFixed(1)}s · W${st.surv.bestWave}`;
    } else if (stage.mode === 'evo_lab') {
      const alive = st.evoPop.filter(c => c.alive).length;
      const left = Math.max(0, (st.evoGenDuration - st.evoGenTicks) / 60);
      const curBest = st.evoPop.reduce((m, c) => Math.max(m, Math.round(c.fitness)), st.evoBestFitness);
      $('evoGen').textContent = `Gen ${st.evoGen}`;
      $('evoDiff').textContent = `Lv.${st.evoLabDiff}`;
      $('evoAlive').textContent = `${alive}/${st.evoPop.length}`;
      $('evoTimer').textContent = left.toFixed(1) + 's';
      $('evoBest').textContent = curBest;
    }

    const snackBtn = $('btnSnack');
    if (st.snackCd > 0) {
      snackBtn.disabled = true;
      snackBtn.innerHTML = `🍬 ${Math.ceil(st.snackCd / 60)}s`;
    } else {
      snackBtn.disabled = stage.mode === 'evo_lab';
      snackBtn.innerHTML = `${I18N.t('btnSnack')} <kbd>R</kbd>`;
    }
  }

  let lastTowerFailFloor = 1;
  Sim.on('towerEnd', ({ clearedAll, floor, bestFloor, tier, reason, breakdown, runNp, nearMisses, mods }) => {
    lastTowerFailFloor = floor;
    const tierKey = fl => fl >= 86 ? 'tier_gm' : fl >= 71 ? 'tier_m' : fl >= 51 ? 'tier_d' : fl >= 36 ? 'tier_p' : fl >= 21 ? 'tier_g' : fl >= 11 ? 'tier_s' : 'tier_b';
    $('twResTitle').textContent = clearedAll ? I18N.t('towerWinTitle') : I18N.t('towerEndTitle', { fl: floor });
    $('twResTitle').className = 'cm-title ' + (clearedAll ? 'pass' : 'fail');
    $('twResTier').textContent = I18N.t('towerTierLine', { icon: tier.icon, tier: I18N.t(tierKey(clearedAll ? 100 : floor)), name: Sim.state.petName, lv: Sim.state.evoLevel });
    $('twResTier').style.color = tier.color;
    const modTxt = mods && mods.length ? ` · ${mods.map(m => m.icon + I18N.t('mod_' + m.id)).join(', ')}` : '';
    $('twResStats').textContent = I18N.t('towerStatsLine', { best: bestFloor, nm: nearMisses, np: runNp }) + modTxt;
    $('twResDiag').textContent = clearedAll
      ? '✨ 100F CLEAR!'
      : I18N.t('towerDiagLine', { reason, detail: breakdown.length ? breakdown.join(' · ') : reason });
    $('btnTowerDrill').textContent = I18N.t('towerDrillModalBtn', { fl: floor });
    $('btnTowerDrill').classList.toggle('hidden', clearedAll);
    $('towerModal').classList.remove('hidden');
    renderSkills();
  });

  $('btnTowerDrill').onclick = () => {
    Sound.click();
    $('towerModal').classList.add('hidden');
    Sim.startTowerRun(lastTowerFailFloor, true);
  };
  $('btnTowerRestart').onclick = () => {
    Sound.click();
    $('towerModal').classList.add('hidden');
    Sim.startTowerRun(1, false);
  };
  $('btnTowerToSandbox').onclick = () => {
    Sound.click();
    $('towerModal').classList.add('hidden');
    Sim.loadStage('sandbox');
  };
  $('btnTowerRetryFromDrill').onclick = () => {
    Sound.click();
    Sim.startTowerRun(1, false);
  };

  // ---------- v11: Living AI Companion Speech Bar & Auto-Coach + i18n ----------
  const MOOD_ICONS = { happy: '😊', excited: '🤩', confident: '😎', determined: '😤', curious: '🧐', focused: '🧠' };
  function runCompanionAction(act, arg) {
    Sound.click();
    $('towerModal').classList.add('hidden');
    if (act === 'towerStart') Sim.startTowerRun(1, false);
    else if (act === 'towerDrill') Sim.startTowerRun(arg || 1, true);
    else if (act === 'evoLab') Sim.loadStage('evo_lab');
    else if (act === 'survival') Sim.loadStage('survival');
    else if (act === 'praise') Sim.praise();
    else if (act === 'snack') Sim.dropGoldenSnack();
    else if (act === 'openSkills') document.querySelector('.side-tab[data-tab="skills"]')?.click();
  }

  function updateCompanionMeta() {
    const inst = Sim.state.instincts;
    $('aiChatName').textContent = `${Sim.state.petName} (Lv.${Sim.state.evoLevel})`;
    $('aiChatInstinct').textContent = I18N.t('instinctFmt', {
      r: inst.reflections, w: inst.wallMargin.toFixed(2), d: inst.droneCaution.toFixed(2), f: inst.foodDrive.toFixed(2),
    });
    const btn = $('btnAutoCoach');
    btn.classList.toggle('on', Sim.state.autoCoach);
    btn.textContent = Sim.state.autoCoach ? I18N.t('btnAutoOn') : I18N.t('btnAutoOff');
  }

  Sim.on('aiSpeak', ({ text, mood, actions }) => {
    $('aiChatAvatar').textContent = MOOD_ICONS[mood] || '🧠';
    $('aiChatMsg').textContent = text;
    updateCompanionMeta();
    const wrap = $('aiChatActions');
    wrap.innerHTML = '';
    for (const a of (actions || [])) {
      const b = document.createElement('button');
      b.className = 'btn sm primary';
      b.textContent = a.label;
      b.onclick = () => runCompanionAction(a.act, a.arg);
      wrap.appendChild(b);
    }
  });

  $('aiChatInitBtn').onclick = () => runCompanionAction('towerStart');
  $('btnAutoCoach').onclick = () => {
    Sound.click();
    Sim.setAutoCoach(!Sim.state.autoCoach);
    updateCompanionMeta();
  };
  Sim.on('stats', updateCompanionMeta);

  function refreshLocalizedUI() {
    I18N.applyDom();
    renderStages();
    updateCompanionMeta();
    document.querySelectorAll('#qBars .q-name').forEach((el, i) => {
      el.textContent = I18N.t('act' + i);
    });
    if (!Sim.state.lastSpeech) {
      $('aiChatMsg').textContent = I18N.t('initChat');
      const initB = $('aiChatInitBtn');
      if (initB) initB.textContent = I18N.t('initChatBtn');
    }
  }

  const selLang = $('selLang');
  if (selLang) {
    selLang.value = I18N.lang;
    selLang.onchange = () => { Sound.click(); I18N.setLang(selLang.value); };
  }
  I18N.onChange(refreshLocalizedUI);
  refreshLocalizedUI();

  let lastRelicSig = null;
  Sim.on('raising', () => { if (!$('tabRaising').classList.contains('hidden')) renderRaising(); });
  Sim.on('missionClear', ({ label, reward }) => toast(`🎯 미션 완료! [${label}] (+${reward} NP)`));
  Sim.on('achievement', a => toast(`🏅 훈장 획득! ${a.icon} ${a.name} (+${a.np} NP)`));

  // ---------- Loop ----------
  let frameCount = 0;
  function loop() {
    const steps = Sim.state.speed;
    for (let i = 0; i < steps; i++) {
      if (Sim.state.challenge.active && Sim.state.challenge.result) break;
      Sim.stepPhysics();
    }
    Sim.renderArena(arenaCtx);
    if (frameCount % 3 === 0) {
      if (!$('tabBrain').classList.contains('hidden')) drawNetwork();
      if (!$('tabRaising').classList.contains('hidden') && frameCount % 15 === 0) renderRaising();
      syncHud();
    }
    frameCount++;
    requestAnimationFrame(loop);
  }

  renderStages();
  renderSkills();
  renderRaising();
  drawChart();
  syncHud();
  requestAnimationFrame(loop);
})();
