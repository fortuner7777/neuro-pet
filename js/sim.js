// ============================================================
//  NEURO-PET v3 — 5-Form Evolution, Roguelike Dungeon (Boss + Relics),
//  Wave-Escalating Survival, 12-Creature Evolution Lab & Skills
// ============================================================

const STAGES = [
  {
    id: 'sandbox',
    name: '자유 훈련장',
    desc: '데이터·방화벽·벽을 자유롭게 배치하고 코스 코드로 공유할 수 있어요.',
    mode: 'sandbox',
    foodCount: 11, superChance: 0.18, hazards: 4, movingHazards: 0, walls: [],
  },
  {
    id: 'tower',
    name: '🗼 도전의 탑',
    desc: '개입 불가! 1차로 훈련시킨 AI의 순수 뇌 실력으로 100층까지 돌파하세요. 막힌 층은 원클릭 특훈 가능!',
    mode: 'tower',
    foodCount: 10, superChance: 0.2, hazards: 3, movingHazards: 1, walls: [],
  },
  {
    id: 'roguelike',
    name: '⚔ 로그라이크',
    desc: '학습시킨 AI로 층마다 던전을 돌파하고 유물(3택 1)을 모으세요! 5층마다 보스 등장!',
    mode: 'roguelike',
    foodCount: 10, superChance: 0.2, hazards: 3, movingHazards: 1, walls: [],
  },
  {
    id: 'survival',
    name: '🔥 무한 서바이벌',
    desc: '에너지가 0이 되기 전에 데이터를 먹고, 15초마다 강해지는 웨이브에서 끝까지 살아남으세요!',
    mode: 'survival',
    foodCount: 9, superChance: 0.22, hazards: 4, movingHazards: 2, walls: [],
  },
  {
    id: 'evo_lab',
    name: '🧬 진화 실험실',
    desc: '12마리가 동시에 경쟁하며 세대마다 상위 뇌가 복제·돌연변이됩니다. 1등 뇌를 메인으로 이식해 보세요!',
    mode: 'evo_lab',
    foodCount: 22, superChance: 0.22, hazards: 6, movingHazards: 2, walls: [],
  },
  {
    id: 'stage1',
    name: '시험 1: 탐색',
    desc: '30초 안에 데이터 블록 9개 이상 먹기',
    mode: 'challenge', duration: 30, goalEats: 9, maxHits: 99,
    foodCount: 10, superChance: 0.18, hazards: 0, movingHazards: 0, walls: [],
  },
  {
    id: 'stage2',
    name: '시험 2: 회피',
    desc: '35초 안에 데이터 10개 먹기 (충돌 3회 이하)',
    mode: 'challenge', duration: 35, goalEats: 10, maxHits: 3,
    foodCount: 10, superChance: 0.2, hazards: 7, movingHazards: 0, walls: [],
  },
  {
    id: 'stage3',
    name: '시험 3: 바이러스',
    desc: '40초 안에 움직이는 바이러스를 피해 데이터 12개 먹기 (충돌 4회 이하)',
    mode: 'challenge', duration: 40, goalEats: 12, maxHits: 4,
    foodCount: 11, superChance: 0.25, hazards: 3, movingHazards: 4, walls: [],
  },
  {
    id: 'stage4',
    name: '시험 4: 미로',
    desc: '45초 안에 미로 벽과 방화벽 사이에서 데이터 14개 먹기 (충돌 5회 이하)',
    mode: 'challenge', duration: 45, goalEats: 14, maxHits: 5,
    foodCount: 12, superChance: 0.3, hazards: 4, movingHazards: 2,
    walls: [
      { x: 310, y: 155, w: 24, h: 230 },
      { x: 665, y: 265, w: 24, h: 230 },
      { x: 420, y: 315, w: 165, h: 24 },
    ],
  },
];

const MAX_EVO_LEVEL = 100;
const EVO_FORMS = [
  { name: '원시 세포',        color: '#4ff4ff' },
  { name: '데이터 유충',      color: '#38e8c6' },
  { name: '신경 가오리',      color: '#7cff8a' },
  { name: '사이버 해파리',    color: '#70a1ff' },
  { name: '플라즈마 상어',    color: '#00d2d3' },
  { name: '사이버 드래곤',    color: '#ffd166' },
  { name: '퀀텀 피닉스',      color: '#ff9f43' },
  { name: '아스트랄 리바이어던', color: '#a29bfe' },
  { name: '차원 수호자',      color: '#ff70e6' },
  { name: '오메가 특이점',    color: '#ffffff' },
];
const EVO_TIERS = EVO_FORMS; // alias for compatibility

function eatsForLevel(lv) {
  if (lv <= 1) return 0;
  const k = lv - 1;
  return Math.floor(3 * k + 0.62 * k * k);
}
function levelForEats(eats) {
  let lv = 1;
  while (lv < MAX_EVO_LEVEL && eats >= eatsForLevel(lv + 1)) lv++;
  return lv;
}
function getEvoInfo(lv) {
  const level = Math.max(1, Math.min(MAX_EVO_LEVEL, lv || 1));
  const majorIdx = Math.min(9, Math.floor((level - 1) / 10));
  const form = EVO_FORMS[majorIdx];
  return { level, majorIdx, formName: form.name, name: `Lv.${level} ${form.name}`, color: form.color };
}

const SKILLS = [
  { id: 'agility',    name: '민첩성',     icon: '🌀', max: 5, costs: [8, 16, 28, 45, 70],  desc: '선회력과 이동 속도가 부드럽고 민첩해집니다 (+10%/Lv)' },
  { id: 'vision',     name: '광각 센서',   icon: '👁', max: 4, costs: [10, 22, 38, 60],     desc: '위험과 데이터를 더 멀리서 미리 감지합니다 (+35px/Lv)' },
  { id: 'dash',       name: '⚡ 대시 해금', icon: '⚡', max: 3, costs: [15, 35, 65],         desc: '6번째 신경망 행동 [대시] 해금! AI가 스스로 가속 타이밍을 학습합니다' },
  { id: 'magnet',     name: '데이터 자석', icon: '🧲', max: 4, costs: [12, 24, 42, 65],     desc: '가까운 데이터 블록을 부드럽게 끌어당깁니다' },
  { id: 'metabolism', name: '대사 효율',   icon: '🔋', max: 4, costs: [10, 20, 36, 55],     desc: '서바이벌 모드에서 에너지 소모가 느려집니다 (-14%/Lv)' },
];

const ROGUELIKE_RELICS = [
  { id: 'shield',   icon: '🛡', name: '방화벽 실드',   desc: '매 층 시작 시 충돌 1회를 막아주는 방어막 생성' },
  { id: 'overclock',icon: '⚡', name: '과충전 코어',   desc: '이동 속도·선회력 +16% (중첩 가능)' },
  { id: 'gravity',  icon: '🧲', name: '중력 특이점',   desc: '데이터 끌어당김 범위 +65px (중첩 가능)' },
  { id: 'nanoheal', icon: '❤', name: '나노 수복',     desc: '최대 체력 +1 및 체력 2 즉시 회복' },
  { id: 'shockwave',icon: '💥', name: '데이터 충격파', desc: '데이터를 먹을 때 근처 방화벽을 밀어내는 충격파 발사' },
  { id: 'chronos',  icon: '⏱', name: '시간 왜곡',     desc: '층 제한시간 +10초, 적 이동속도 -20%' },
  { id: 'goldalgo', icon: '✨', name: '황금 알고리즘', desc: '황금 데이터 등장 확률 2배 & NP 획득량 +100%' },
  { id: 'eagleeye', icon: '👁', name: '초감각 시야',   desc: '센서 감지 거리 +85px (장애물 미리 회피)' },
];

const SURV_LAYOUTS = [
  { name: '개방 구역', walls: [] },
  { name: '쌍둥이 기둥', walls: [
    { x: 310, y: 220, w: 26, h: 210 },
    { x: 664, y: 220, w: 26, h: 210 },
  ]},
  { name: '십자 회랑', walls: [
    { x: 488, y: 120, w: 24, h: 150 },
    { x: 488, y: 380, w: 24, h: 150 },
    { x: 240, y: 313, w: 170, h: 24 },
    { x: 590, y: 313, w: 170, h: 24 },
  ]},
  { name: '미로 관문', walls: [
    { x: 260, y: 130, w: 24, h: 220 },
    { x: 716, y: 300, w: 24, h: 220 },
    { x: 410, y: 200, w: 180, h: 24 },
    { x: 410, y: 426, w: 180, h: 24 },
  ]},
  { name: '사분면 협곡', walls: [
    { x: 200, y: 180, w: 150, h: 22 },
    { x: 650, y: 180, w: 150, h: 22 },
    { x: 200, y: 448, w: 150, h: 22 },
    { x: 650, y: 448, w: 150, h: 22 },
    { x: 488, y: 250, w: 24, h: 150 },
  ]},
];

const ACTION_NAMES = ['직진', '좌회전', '우회전', '급좌회전', '급우회전', '⚡대시'];
const TURN_TARGETS = [0, -0.068, 0.068, -0.148, 0.148, 0];
const SPEED_TARGETS = [4.0, 3.65, 3.65, 2.55, 2.55, 7.2];
const RAY_ANGLES = [-1.88, -1.25, -0.62, 0, 0.62, 1.25, 1.88];

const PERSONALITIES = [
  { id: 'balanced', name: '⚖ 균형형',    desc: '먹이와 회피를 고르게 학습합니다.', foodMult: 1.0, hazardMult: 1.0, proxMult: 1.0, approachMult: 1.0 },
  { id: 'hunter',   name: '⚔ 사냥꾼',    desc: '데이터 보상 +40% · 공격적으로 먹이를 추격합니다.', foodMult: 1.4, hazardMult: 0.75, proxMult: 0.5, approachMult: 1.45 },
  { id: 'survivor', name: '🛡 생존주의자', desc: '위험 회피 보상 +65% · 안전하게 살아남습니다.', foodMult: 0.9, hazardMult: 1.65, proxMult: 1.9, approachMult: 0.85 },
];

const ACHIEVEMENTS = [
  { id: 'first10',  icon: '🐣', name: '첫 걸음',     desc: '데이터 10개 먹기',            np: 10, check: st => st.totalEats >= 10 },
  { id: 'train1k',  icon: '🧠', name: '신경망 각성',  desc: '신경망 학습 1,000회 달성',     np: 15, check: (st, ag) => ag.trainSteps >= 1000 },
  { id: 'dash',     icon: '⚡', name: '광속 대시',   desc: '대시 스킬 해금',              np: 15, check: st => st.skills.dash >= 1 },
  { id: 'dragon',   icon: '🐉', name: '드래곤 진화',  desc: 'Lv.51 사이버 드래곤 도달',    np: 35, check: st => st.evoLevel >= 51 },
  { id: 'celestial',icon: '🌌', name: '오메가 마스터', desc: 'Lv.100 오메가 특이점 달성',   np: 100, check: st => st.evoLevel >= 100 },
  { id: 'boss5f',   icon: '⚔', name: '던전 정복자',  desc: '로그라이크 5F 보스 돌파',     np: 35, check: st => st.rogue.bestFloor >= 5 },
  { id: 'surv60',   icon: '🔥', name: '불사신',      desc: '서바이벌 60초 이상 생존',      np: 30, check: st => st.surv.bestTime >= 60 },
  { id: 'alltests', icon: '🎓', name: '수석 졸업',   desc: '시험 1~4 모두 통과',          np: 40, check: st => ['stage1','stage2','stage3','stage4'].every(id => st.clearedStages[id]) },
];

const MISSION_POOL = [
  { type: 'eat',     label: n => `데이터 ${n}개 먹기`,          targets: [10, 18, 30], reward: [10, 16, 24] },
  { type: 'praise',  label: n => `AI 칭찬하기 (${n}회)`,         targets: [3, 5],       reward: [8, 12] },
  { type: 'nohit',   label: n => `충돌 없이 ${n}초 버티기`,      targets: [12, 20, 30], reward: [12, 18, 26] },
  { type: 'train',   label: n => `신경망 학습 ${n}회 추가`,      targets: [300, 600],   reward: [12, 20] },
  { type: 'floor',   label: n => `로그라이크 ${n}층 돌파하기`,    targets: [1, 2, 3],    reward: [14, 22, 32] },
];

const TOWER_TIERS = [
  { minFloor: 86, name: '그랜드마스터', icon: '👑', color: '#ffd166' },
  { minFloor: 71, name: '마스터',       icon: '🔥', color: '#ff6b9d' },
  { minFloor: 51, name: '다이아',       icon: '💎', color: '#4ff4ff' },
  { minFloor: 36, name: '플래티넘',     icon: '💠', color: '#72efdd' },
  { minFloor: 21, name: '골드',         icon: '🥇', color: '#fbbf24' },
  { minFloor: 11, name: '실버',         icon: '🥈', color: '#cbd5e1' },
  { minFloor: 1,  name: '브론즈',       icon: '🥉', color: '#cd7f32' },
];

const STAGE_MODIFIERS = {
  fog:     { id: 'fog',     icon: '🌫️', name: '안개 구역', desc: '시야 30% 감소' },
  turbo:   { id: 'turbo',   icon: '⚡',  name: '가속 지대', desc: '전체 속도 1.32배' },
  poison:  { id: 'poison',  icon: '☠️', name: '독 데이터', desc: '보라색 함정 데이터 출현' },
  hunter:  { id: 'hunter',  icon: '👁️', name: '헌터 추격', desc: '추적 헌터 드론 출현' },
  gravity: { id: 'gravity', icon: '🧲', name: '중력장',    desc: '중앙 소용돌이 인력' },
};

function getTowerTier(floor) {
  for (const t of TOWER_TIERS) if (floor >= t.minFloor) return t;
  return TOWER_TIERS[TOWER_TIERS.length - 1];
}

const SAVE_KEY = 'rlCreatureBrain_v9';
const LEGACY_SAVE_KEYS = ['rlCreatureBrain_v8', 'rlCreatureBrain_v7', 'rlCreatureBrain_v6', 'rlCreatureBrain_v5', 'rlCreatureBrain_v2'];
const BASE_OBS = 22;

const Sim = (() => {
  const WORLD_W = 1000, WORLD_H = 650;
  const agent = new DQNAgent(BASE_OBS * 2, 6);

  const state = {
    stageId: 'sandbox',
    speed: 1,
    showRays: true,
    tool: 'food',
    tick: 0,

    creature: null,

    // Evolution Lab
    evoPop: [],
    evoGen: 1,
    evoGenTicks: 0,
    evoGenDuration: 18 * 60,
    evoBestFitness: 0,
    evoChampionMLP: null,
    evoLabDiff: 1,
    evoLabMapName: '개방 구역',

    // Arena entities
    foods: [],
    hazards: [],
    walls: [],
    ghostWalls: [],
    ghostTimer: 0,
    dangerZones: [],
    boss: null,
    beams: [], // data laser beams hitting boss
    particles: [],
    floaters: [],
    rings: [],

    // Lifetime & progression
    petName: 'NEURO-01',
    personality: 'balanced',
    achievements: {},
    missions: [],
    noHitSec: 0,
    snackCd: 0,
    np: 0,
    skills: { agility: 0, vision: 0, dash: 0, magnet: 0, metabolism: 0 },
    totalEats: 0,
    totalHits: 0,
    totalPraises: 0,
    totalScolds: 0,
    evoLevel: 1,
    evoTier: 0,
    clearedStages: {},

    // Roguelike Dungeon state
    rogue: {
      active: false,
      pausedForRelic: false,
      over: false,
      floor: 1,
      hp: 4,
      maxHp: 4,
      shield: 0,
      eats: 0,
      goal: 8,
      timeLeft: 32,
      relics: [], // array of relic ids
      runNp: 0,
      bestFloor: 0,
    },

    // Wave-Escalating Survival state
    surv: {
      time: 0,
      bestTime: 0,
      wave: 1,
      bestWave: 1,
      score: 0,
      bestScore: 0,
      over: false,
      waveTimer: 0,
    },

    // 100F AI Challenge Tower + Drill Mode state
    tower: {
      active: false,
      drill: false, // true = 1-click weakness drill (live training ON!)
      over: false,
      clearedAll: false,
      floor: 1,
      bestFloor: 0,
      hp: 3,
      maxHp: 3,
      eats: 0,
      goal: 7,
      timeLeft: 30,
      runNp: 0,
      nearMisses: 0,
      failReasons: { wall: 0, firewall: 0, drone: 0, hunter: 0, poison: 0, boss: 0, timeout: 0 },
    },
    activeMods: [], // active STAGE_MODIFIERS ids for current floor/wave
    nearMissCd: 0,
    nearMissCombo: 0,
    thought: '',
    thoughtColor: '#4ff4ff',
    thoughtTimer: 0,

    // Self-Learning Tactical Instincts + Autonomous Coach + Companion Speech
    instincts: {
      wallMargin: 1.0,
      droneCaution: 1.0,
      foodDrive: 1.0,
      poisonFear: 1.0,
      reflections: 0,
    },
    autoCoach: false,
    autoCoachTimer: 0,
    lastSpeechTick: 0,
    lastSpeech: null,

    // Learning curve
    windowReward: 0, windowEats: 0, windowHits: 0, windowTicks: 0,
    history: [],

    challenge: { active: false, timeLeft: 0, eats: 0, hits: 0, result: null },

    decisionStep: 0,
    accumReward: 0,
  };

  const listeners = {};
  const emit = (ev, payload) => (listeners[ev] || []).forEach(fn => fn(payload));

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function hasMod(id) { return state.activeMods.includes(id); }

  // ---------- Relic & Skill Effective Stats ----------
  function relicCount(id) {
    if (!state.rogue.active) return 0;
    let n = 0;
    for (const r of state.rogue.relics) if (r === id) n++;
    return n;
  }
  function rayLen() {
    const base = 240 + state.skills.vision * 35 + relicCount('eagleeye') * 85;
    return hasMod('fog') ? base * 0.70 : base;
  }
  function agilityMult() { return (1 + state.skills.agility * 0.10) * (1 + relicCount('overclock') * 0.16); }
  function allowedActions() { return state.skills.dash > 0 ? 6 : 5; }
  function dashCooldownTicks() { return Math.max(22, 56 - (state.skills.dash - 1) * 14); }
  function magnetRadius() {
    const base = state.skills.magnet > 0 ? 34 + state.skills.magnet * 20 : 0;
    return base + relicCount('gravity') * 65;
  }
  function energyDrainRate() {
    return (0.052 + (state.surv.wave - 1) * 0.008) * Math.pow(0.86, state.skills.metabolism);
  }
  function evoProgress() {
    const lv = state.evoLevel;
    if (lv >= MAX_EVO_LEVEL) return { pct: 100, label: 'Lv.100 MAX', cur: state.totalEats, target: eatsForLevel(MAX_EVO_LEVEL) };
    const curReq = eatsForLevel(lv);
    const nextReq = eatsForLevel(lv + 1);
    const span = Math.max(1, nextReq - curReq);
    const done = Math.max(0, state.totalEats - curReq);
    return {
      pct: Math.min(100, Math.round((done / span) * 100)),
      label: `${state.totalEats}/${nextReq}`,
      cur: state.totalEats,
      target: nextReq,
    };
  }

  // ---------- Personality, IQ, Missions, Achievements, Snack ----------
  function getPersonality() {
    return PERSONALITIES.find(p => p.id === state.personality) || PERSONALITIES[0];
  }
  function setPersonality(id) {
    if (!PERSONALITIES.some(p => p.id === id)) return;
    state.personality = id;
    saveBrain();
    emit('raising');
  }
  function setPetName(name) {
    const clean = String(name || '').trim().slice(0, 14);
    if (!clean) return;
    state.petName = clean;
    saveBrain();
    emit('raising');
  }
  function dropGoldenSnack() {
    if (state.snackCd > 0 || isPureTower()) return false;
    const c = state.creature;
    const tx = clamp(c.x + Math.cos(c.angle) * 105, 30, WORLD_W - 30);
    const ty = clamp(c.y + Math.sin(c.angle) * 105, 30, WORLD_H - 30);
    spawnFood(tx, ty, true);
    addRing(tx, ty, '#ffd166', 48);
    addBurst(tx, ty, '#ffd166', 12, 3);
    addFloater(tx, ty - 14, '🍬 황금 간식!', '#ffd166');
    state.snackCd = 360; // 6 seconds at 1x
    Sound.eatSuper();
    return true;
  }

  function computeIQ() {
    const totalEvents = state.totalEats + state.totalHits;
    const avoidance = totalEvents > 0 ? Math.round((state.totalEats / totalEvents) * 100) : 50;
    const recentHist = state.history.slice(-6);
    const avgReward = recentHist.length ? recentHist.reduce((s, h) => s + h.reward, 0) / recentHist.length : 0;
    const clearedCnt = Object.values(state.clearedStages).filter(Boolean).length;
    const raw =
      50
      + Math.min(35, Math.floor(agent.trainSteps / 140))
      + Math.min(25, Math.max(0, Math.round((avoidance - 50) * 0.55)))
      + Math.min(20, Math.max(0, Math.round(avgReward * 1.4)))
      + Math.min(20, state.rogue.bestFloor * 3)
      + Math.min(15, Math.floor(state.surv.bestTime / 6))
      + clearedCnt * 5;
    const iq = clamp(raw, 45, 200);
    const grade = iq >= 170 ? 'S+' : iq >= 145 ? 'S' : iq >= 125 ? 'A' : iq >= 105 ? 'B' : iq >= 85 ? 'C' : iq >= 68 ? 'D' : 'F';
    return { iq, grade, avoidance, avgReward: +avgReward.toFixed(1) };
  }

  function rollMission(existingTypes = []) {
    const pool = MISSION_POOL.filter(m => !existingTypes.includes(m.type));
    const tpl = (pool.length ? pool : MISSION_POOL)[Math.floor(Math.random() * (pool.length || MISSION_POOL.length))];
    const tier = Math.floor(Math.random() * tpl.targets.length);
    return {
      id: Math.random().toString(36).slice(2, 8),
      type: tpl.type,
      target: tpl.targets[tier],
      reward: tpl.reward[tier],
      progress: 0,
      label: tpl.label(tpl.targets[tier]),
    };
  }
  function ensureMissions() {
    if (!Array.isArray(state.missions)) state.missions = [];
    while (state.missions.length < 3) {
      state.missions.push(rollMission(state.missions.map(m => m.type)));
    }
  }
  function progressMissions(type, delta, isAbsolute = false) {
    ensureMissions();
    let changed = false;
    for (let i = 0; i < state.missions.length; i++) {
      const m = state.missions[i];
      if (m.type !== type) continue;
      m.progress = isAbsolute ? Math.max(m.progress, delta) : m.progress + delta;
      changed = true;
      if (m.progress >= m.target) {
        state.np += m.reward;
        const doneLabel = m.label;
        const doneReward = m.reward;
        state.missions[i] = rollMission(state.missions.map(x => x.type));
        Sound.evolve();
        emit('missionClear', { label: doneLabel, reward: doneReward });
      }
    }
    if (changed) emit('raising');
  }

  function checkAchievements() {
    let unlockedAny = false;
    for (const a of ACHIEVEMENTS) {
      if (state.achievements[a.id]) continue;
      if (a.check(state, agent)) {
        state.achievements[a.id] = true;
        state.np += a.np;
        unlockedAny = true;
        Sound.clear();
        emit('achievement', a);
      }
    }
    if (unlockedAny) { saveBrain(); emit('raising'); }
  }

  function makeCreature(x, y, mlp = null, color = null) {
    return {
      x, y,
      angle: rand(0, Math.PI * 2),
      angVel: 0, curSpeed: 3.0, r: 14,
      trail: [], mood: 0, moodTimer: 0,
      lastState: new Float32Array(BASE_OBS * 2),
      obsRing: [new Float32Array(BASE_OBS), new Float32Array(BASE_OBS), new Float32Array(BASE_OBS)],
      obsPtr: 0,
      obsInit: false,
      lastAction: 0, prevFoodDist: 300,
      rays: [], invuln: 26, tailPhase: rand(0, 6),
      dashTimer: 0, dashCd: 0, energy: 100, alive: true,
      mlp, color, eats: 0, hits: 0, fitness: 0, isChampion: false,
    };
  }
  state.creature = makeCreature(WORLD_W * 0.5, WORLD_H * 0.5);

  function buySkill(skillId) {
    const sk = SKILLS.find(s => s.id === skillId);
    if (!sk) return false;
    const lv = state.skills[skillId] || 0;
    if (lv >= sk.max) return false;
    const cost = sk.costs[lv];
    if (state.np < cost) return false;
    state.np -= cost;
    state.skills[skillId] = lv + 1;
    if (skillId === 'dash' && lv === 0 && agent.manualEpsilon === null) {
      agent.epsilon = Math.max(agent.epsilon, 0.25);
    }
    saveBrain(); Sound.evolve();
    emit('skills'); emit('stats');
    return true;
  }

  // ---------- Helpers ----------
  function pointInWall(x, y, pad = 16) {
    for (const w of state.walls) {
      if (x >= w.x - pad && x <= w.x + w.w + pad && y >= w.y - pad && y <= w.y + w.h + pad) return true;
    }
    return false;
  }

  function findFreePos(pad = 44, avoidDist = 85) {
    const c = state.creature;
    for (let i = 0; i < 65; i++) {
      const x = rand(pad, WORLD_W - pad), y = rand(pad, WORLD_H - pad);
      if (pointInWall(x, y, 22)) continue;
      if (c && Math.hypot(x - c.x, y - c.y) < avoidDist) continue;
      if (state.boss && Math.hypot(x - state.boss.x, y - state.boss.y) < state.boss.r + 50) continue;
      let ok = true;
      for (const h of state.hazards) if (Math.hypot(x - h.x, y - h.y) < h.r + 26) { ok = false; break; }
      if (ok) return { x, y };
    }
    return { x: rand(pad, WORLD_W - pad), y: rand(pad, WORLD_H - pad) };
  }

  function spawnFood(x, y, superFood = null, isPoison = false) {
    const stage = getStage();
    const pos = (x !== undefined && y !== undefined) ? { x, y } : findFreePos(36, 65);
    const goldBoost = relicCount('goldalgo') > 0 ? 2 : 1;
    const isSuper = isPoison ? false : (superFood !== null ? superFood : Math.random() < Math.min(0.65, (stage.superChance || 0.18) * goldBoost));
    state.foods.push({
      x: clamp(pos.x, 22, WORLD_W - 22),
      y: clamp(pos.y, 22, WORLD_H - 22),
      r: isPoison ? 11 : (isSuper ? 12 : 9), isSuper, isPoison: !!isPoison, pulse: rand(0, Math.PI * 2),
    });
  }

  function spawnHazard(x, y, moving = false, spdMult = 1.0, isHunter = false) {
    const pos = (x !== undefined && y !== undefined) ? { x, y } : findFreePos(55, isHunter ? 180 : 115);
    const ang = rand(0, Math.PI * 2);
    const slow = Math.pow(0.8, relicCount('chronos'));
    const turboBoost = hasMod('turbo') ? 1.32 : 1.0;
    const spd = (moving || isHunter) ? rand(1.15, 1.8) * spdMult * slow * turboBoost : 0;
    state.hazards.push({
      x: clamp(pos.x, 28, WORLD_W - 28),
      y: clamp(pos.y, 28, WORLD_H - 28),
      r: isHunter ? 16 : (moving ? 15 : 17),
      vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      moving: moving || isHunter, isHunter: !!isHunter,
      hunterSpd: isHunter ? (1.28 + Math.min(0.8, spdMult * 0.2)) * turboBoost : 0,
      rot: rand(0, Math.PI * 2),
    });
  }

  function spawnWallBlock(x, y) {
    const w = 68, h = 22;
    state.walls.push({ x: Math.round(clamp(x - w / 2, 16, WORLD_W - w - 16)), y: Math.round(clamp(y - h / 2, 16, WORLD_H - h - 16)), w, h });
  }

  function getStage() { return STAGES.find(s => s.id === state.stageId) || STAGES[0]; }

  // ---------- 100F AI Challenge Tower & Weakness Drill Builder ----------
  const MOD_POOL = ['fog', 'turbo', 'poison', 'hunter', 'gravity'];
  function towerModsForFloor(floor) {
    if (floor < 3) return [];
    const mods = [];
    const m1 = MOD_POOL[(floor - 3) % MOD_POOL.length];
    mods.push(m1);
    if (floor >= 26) {
      const m2 = MOD_POOL[(floor + 1) % MOD_POOL.length];
      if (m2 !== m1) mods.push(m2);
    }
    return mods;
  }

  function setupTowerFloor(floor, drill = false) {
    state.tower.floor = floor;
    state.tower.drill = !!drill;
    state.tower.active = true;
    state.tower.over = false;
    state.tower.clearedAll = false;
    state.tower.eats = 0;
    const isBoss = floor % 5 === 0;
    state.tower.goal = isBoss ? (8 + Math.min(14, Math.floor(floor / 5) * 2)) : (6 + Math.min(12, Math.floor(floor / 4)));
    state.tower.timeLeft = isBoss ? 40 : Math.max(24, 34 - Math.floor(floor / 12));
    state.activeMods = towerModsForFloor(floor);

    const layout = SURV_LAYOUTS[(floor - 1) % SURV_LAYOUTS.length];
    state.walls = layout.walls.map(w => ({ ...w }));
    state.foods = []; state.hazards = []; state.boss = null; state.beams = [];
    state.particles = []; state.floaters = []; state.rings = []; state.dangerZones = [];

    const c = makeCreature(120, WORLD_H / 2);
    if (pointInWall(c.x, c.y, 26)) { c.x = 70; c.y = 85; }
    c.invuln = 45;
    state.creature = c;

    const staticH = Math.min(8, 2 + Math.floor(floor / 8));
    const movingH = Math.min(7, 1 + Math.floor(floor / 6));
    const spdMult = 1 + Math.min(1.1, (floor - 1) * 0.022);
    for (let i = 0; i < staticH; i++) spawnHazard(undefined, undefined, false);
    for (let i = 0; i < movingH; i++) spawnHazard(undefined, undefined, true, spdMult);
    if (hasMod('hunter')) spawnHazard(WORLD_W - 110, WORLD_H / 2, true, spdMult, true);

    if (isBoss) {
      const bHp = state.tower.goal;
      state.boss = {
        x: WORLD_W * 0.72, y: WORLD_H * 0.5, r: 34,
        vx: 1.5 + Math.min(1.5, floor * 0.02), vy: 1.2 + Math.min(1.3, floor * 0.018),
        hp: bHp, maxHp: bHp, rot: 0, hitFlash: 0,
      };
    }

    for (let i = 0; i < 10; i++) spawnFood();
    if (hasMod('poison')) {
      const pCount = floor >= 40 ? 4 : 3;
      for (let i = 0; i < pCount; i++) spawnFood(undefined, undefined, false, true);
    }

    const s0 = senseFor(c);
    c.lastState.set(s0);
    c.lastAction = agent.act(s0, allowedActions(), !drill);
    c.prevFoodDist = nearestFoodFor(c).dist;

    const tier = getTowerTier(floor);
    const modTxt = state.activeMods.length ? ' · ' + state.activeMods.map(id => STAGE_MODIFIERS[id].icon + STAGE_MODIFIERS[id].name).join(' + ') : '';
    addFloater(
      WORLD_W / 2, 108,
      drill ? `🏋️ ${floor}F 집중 특훈장 (실시간 학습 ON)${modTxt}` : `🗼 ${floor}F [${tier.icon} ${tier.name}]${isBoss ? ' · 👹 BOSS' : ''}${modTxt}`,
      drill ? '#7cff8a' : tier.color
    );
    emit('tower'); emit('stats');
  }

  function startTowerRun(startFloor = 1, drill = false) {
    state.stageId = 'tower';
    state.rogue.active = false; state.rogue.over = false; state.rogue.pausedForRelic = false;
    state.evoPop = [];
    state.tower.hp = 3; state.tower.maxHp = 3;
    state.tower.runNp = 0; state.tower.nearMisses = 0;
    state.tower.failReasons = { wall: 0, firewall: 0, drone: 0, hunter: 0, poison: 0, boss: 0, timeout: 0 };
    state.nearMissCombo = 0; state.nearMissCd = 0;
    setupTowerFloor(Math.max(1, Math.min(100, startFloor)), drill);
    emit('stageChanged', getStage());
  }

  // ---------- Roguelike Dungeon Floor Builder ----------
  function startRoguelikeRun() {
    state.rogue.active = true;
    state.rogue.pausedForRelic = false;
    state.rogue.over = false;
    state.rogue.floor = 1;
    state.rogue.maxHp = 4;
    state.rogue.hp = 4;
    state.rogue.relics = [];
    state.rogue.runNp = 0;
    setupRoguelikeFloor(1);
  }

  function setupRoguelikeFloor(floor) {
    state.rogue.floor = floor;
    state.rogue.pausedForRelic = false;
    state.rogue.eats = 0;
    state.rogue.shield = relicCount('shield');
    state.rogue.timeLeft = 32 + Math.min(18, floor * 2) + relicCount('chronos') * 10;

    state.walls = [];
    state.foods = [];
    state.hazards = [];
    state.beams = [];
    state.boss = null;

    const isBoss = floor % 5 === 0;

    // Procedural dungeon walls on non-boss floors >= 2
    if (!isBoss && floor >= 2) {
      const pattern = floor % 3;
      if (pattern === 0) {
        state.walls.push({ x: 320, y: 140, w: 22, h: 170 }, { x: 658, y: 340, w: 22, h: 170 });
      } else if (pattern === 1) {
        state.walls.push({ x: 410, y: 200, w: 180, h: 22 }, { x: 410, y: 428, w: 180, h: 22 });
      } else {
        state.walls.push({ x: 250, y: 310, w: 140, h: 22 }, { x: 610, y: 310, w: 140, h: 22 });
      }
    }

    // Place creature safely
    const c = makeCreature(140, WORLD_H * 0.5);
    state.creature = c;

    if (isBoss) {
      const bossHp = 8 + Math.floor(floor / 5) * 4;
      state.rogue.goal = bossHp;
      const slow = Math.pow(0.8, relicCount('chronos'));
      state.boss = {
        x: WORLD_W * 0.65, y: WORLD_H * 0.5,
        vx: 1.45 * slow, vy: 1.15 * slow,
        r: 42, hp: bossHp, maxHp: bossHp,
        rot: 0, hitFlash: 0,
      };
      const extraM = Math.min(4, 1 + Math.floor(floor / 5));
      for (let i = 0; i < extraM; i++) spawnHazard(undefined, undefined, true, 1.0);
      for (let i = 0; i < 10; i++) spawnFood();
      addFloater(WORLD_W / 2, 110, `⚠ BOSS FLOOR ${floor}F! 데이터를 먹어 보스를 파괴하세요!`, '#ff4d6d');
    } else {
      state.rogue.goal = 6 + floor * 2;
      const staticCount = Math.min(7, 2 + Math.floor(floor * 0.8));
      const movingCount = Math.min(6, Math.floor(floor * 0.65));
      for (let i = 0; i < staticCount; i++) spawnHazard(undefined, undefined, false);
      for (let i = 0; i < movingCount; i++) spawnHazard(undefined, undefined, true, 0.9 + floor * 0.05);
      for (let i = 0; i < 10; i++) spawnFood();
      addFloater(WORLD_W / 2, 110, `⚔ DUNGEON ${floor}F — 데이터 ${state.rogue.goal}개 수집!`, '#4ff4ff');
    }

    const s0 = senseFor(c);
    c.lastState.set(s0);
    c.lastAction = agent.act(s0, allowedActions());
    c.prevFoodDist = nearestFoodFor(c).dist;
    emit('stats');
  }

  function offerRelicChoices() {
    state.rogue.pausedForRelic = true;
    const rewardNp = (8 + state.rogue.floor * 4) * (relicCount('goldalgo') > 0 ? 2 : 1);
    state.np += rewardNp;
    state.rogue.runNp += rewardNp;
    if (state.rogue.floor > state.rogue.bestFloor) state.rogue.bestFloor = state.rogue.floor;
    saveBrain();
    Sound.clear();

    // Pick 3 unique random relics
    const pool = [...ROGUELIKE_RELICS];
    const choices = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      choices.push(pool.splice(idx, 1)[0]);
    }
    emit('roguelikeRelic', { floor: state.rogue.floor, rewardNp, choices });
  }

  function pickRelic(relicId) {
    if (!state.rogue.active || !state.rogue.pausedForRelic) return;
    state.rogue.relics.push(relicId);
    if (relicId === 'nanoheal') {
      state.rogue.maxHp++;
      state.rogue.hp = Math.min(state.rogue.maxHp, state.rogue.hp + 2);
    }
    Sound.evolve();
    setupRoguelikeFloor(state.rogue.floor + 1);
  }

  // ---------- Evolution Lab (Curriculum Learning: Obstacles & Maps Escalate!) ----------
  const EVO_COLORS = ['#4ff4ff', '#7cff8a', '#ffd166', '#ff70e6', '#70a1ff', '#ffa502', '#2ed573', '#eccc68', '#a29bfe', '#55efc4', '#fd79a8', '#74b9ff'];

  function applyEvoCurriculum(gen) {
    const diff = Math.min(10, Math.floor((gen - 1) / 2) + 1);
    const layout = SURV_LAYOUTS[(diff - 1) % SURV_LAYOUTS.length];
    state.evoLabDiff = diff;
    state.evoLabMapName = layout.name;
    state.walls = layout.walls.map(w => ({ ...w }));
    state.hazards = [];
    state.dangerZones = [];

    const staticCount = Math.min(8, 3 + Math.floor(diff * 0.7));
    const movingCount = Math.min(10, 2 + gen);
    const spdMult = 1 + Math.min(0.8, (gen - 1) * 0.06);
    for (let i = 0; i < staticCount; i++) spawnHazard(undefined, undefined, false);
    for (let i = 0; i < movingCount; i++) spawnHazard(undefined, undefined, true, spdMult);

    const stage = getStage();
    while (state.foods.length < stage.foodCount) spawnFood();
    addFloater(WORLD_W / 2, 108, `🧬 Gen ${gen} · 난이도 Lv.${diff} [${layout.name}] · 장애물 ${staticCount + movingCount}개`, '#7cff8a');
  }

  function initEvoPopulation(seedFromMain = true) {
    state.evoPop = []; state.evoGen = 1; state.evoGenTicks = 0;
    applyEvoCurriculum(1);
    const baseNet = seedFromMain ? agent.net : null;
    for (let i = 0; i < 12; i++) {
      const pos = findFreePos(60, 0);
      const mlp = (baseNet && i === 0) ? (() => { const m = new MLP(agent.sizes, agent.dueling); m.copyFrom(baseNet, 1); return m; })()
                : (baseNet && i < 8) ? baseNet.cloneMutated(0.14, 0.20)
                : new MLP(agent.sizes, agent.dueling);
      const cr = makeCreature(pos.x, pos.y, mlp, EVO_COLORS[i % EVO_COLORS.length]);
      cr.lastState.set(senseFor(cr, false));
      state.evoPop.push(cr);
    }
    emit('evoGen');
  }

  function nextEvoGeneration() {
    state.evoPop.sort((a, b) => b.fitness - a.fitness);
    const champ = state.evoPop[0];
    if (champ && champ.fitness > state.evoBestFitness) state.evoBestFitness = Math.round(champ.fitness);
    if (champ) { state.evoChampionMLP = new MLP(agent.sizes, agent.dueling); state.evoChampionMLP.copyFrom(champ.mlp, 1.0); }
    const elites = state.evoPop.slice(0, 3);
    state.evoGen++; state.evoGenTicks = 0;
    applyEvoCurriculum(state.evoGen);

    const nextPop = [];
    for (let i = 0; i < 12; i++) {
      const pos = findFreePos(60, 0);
      let mlp;
      if (i < 2) { mlp = new MLP(agent.sizes, agent.dueling); mlp.copyFrom(elites[i].mlp, 1.0); }
      else if (i < 10) mlp = elites[i % elites.length].mlp.cloneMutated(0.12, i < 6 ? 0.12 : 0.24);
      else mlp = new MLP(agent.sizes, agent.dueling);
      const cr = makeCreature(pos.x, pos.y, mlp, EVO_COLORS[i % EVO_COLORS.length]);
      cr.isChampion = i === 0;
      cr.lastState.set(senseFor(cr, false));
      nextPop.push(cr);
    }
    state.evoPop = nextPop;
    Sound.eatSuper(); emit('evoGen');
  }

  function adoptChampionBrain() {
    let best = state.evoChampionMLP;
    if (state.evoPop.length) {
      const sorted = [...state.evoPop].sort((a, b) => b.fitness - a.fitness);
      if (sorted[0]) best = sorted[0].mlp;
    }
    if (!best) return false;
    agent.loadMLP(best); saveBrain(); Sound.clear(); emit('stats');
    return true;
  }

  // ---------- Stage Loader ----------
  function loadStage(stageId, customCourse = null) {
    state.stageId = stageId;
    const stage = getStage();
    state.rogue.active = false;
    state.rogue.pausedForRelic = false;
    state.rogue.over = false;
    state.tower.active = false;
    state.tower.drill = false;
    state.tower.over = false;
    state.activeMods = [];
    state.boss = null;
    state.beams = [];
    state.ghostWalls = []; state.ghostTimer = 0; state.dangerZones = [];
    state.particles = []; state.floaters = []; state.rings = [];

    if (stage.mode === 'tower') {
      startTowerRun(1, false);
      return;
    }
    if (stage.mode === 'roguelike') {
      startRoguelikeRun();
      emit('stageChanged', stage);
      return;
    }

    state.walls = customCourse ? customCourse.walls.map(w => ({ ...w })) : stage.walls.map(w => ({ ...w }));
    state.foods = []; state.hazards = [];

    const c = makeCreature(WORLD_W * 0.5, WORLD_H * 0.5);
    if (pointInWall(c.x, c.y, 26)) { c.x = 120; c.y = WORLD_H * 0.5; }
    state.creature = c;

    if (customCourse) {
      customCourse.hazards.forEach(h => spawnHazard(h.x, h.y, !!h.m));
      customCourse.foods.forEach(f => spawnFood(f.x, f.y, !!f.s));
    } else {
      for (let i = 0; i < stage.hazards; i++) spawnHazard(undefined, undefined, false);
      for (let i = 0; i < stage.movingHazards; i++) spawnHazard(undefined, undefined, true);
      for (let i = 0; i < stage.foodCount; i++) spawnFood();
    }

    state.challenge = { active: stage.mode === 'challenge', timeLeft: stage.duration || 0, eats: 0, hits: 0, result: null };
    state.surv.time = 0; state.surv.wave = 1; state.surv.score = 0; state.surv.over = false; state.surv.waveTimer = 0;

    if (stage.mode === 'evo_lab') {
      initEvoPopulation(true);
    } else {
      state.evoPop = [];
      const s0 = senseFor(c);
      c.lastState.set(s0);
      c.lastAction = agent.act(s0, allowedActions());
      c.prevFoodDist = nearestFoodFor(c).dist;
    }
    state.decisionStep = 0; state.accumReward = 0;
    emit('stageChanged', stage); emit('stats');
  }

  // ---------- Course Share Code ----------
  function exportCourseCode() {
    const payload = {
      v: 1,
      w: state.walls.map(w => [Math.round(w.x), Math.round(w.y), Math.round(w.w), Math.round(w.h)]),
      h: state.hazards.map(h => [Math.round(h.x), Math.round(h.y), h.moving ? 1 : 0]),
      f: state.foods.map(f => [Math.round(f.x), Math.round(f.y), f.isSuper ? 1 : 0]),
    };
    return 'NP1-' + btoa(JSON.stringify(payload));
  }
  function importCourseCode(code) {
    try {
      const clean = code.trim();
      if (!clean.startsWith('NP1-')) return false;
      const obj = JSON.parse(atob(clean.slice(4)));
      if (!obj || !Array.isArray(obj.w) || !Array.isArray(obj.h) || !Array.isArray(obj.f)) return false;
      loadStage('sandbox', {
        walls: obj.w.slice(0, 40).map(a => ({ x: clamp(+a[0], 0, WORLD_W - 20), y: clamp(+a[1], 0, WORLD_H - 20), w: clamp(+a[2], 12, 300), h: clamp(+a[3], 12, 300) })),
        hazards: obj.h.slice(0, 40).map(a => ({ x: clamp(+a[0], 24, WORLD_W - 24), y: clamp(+a[1], 24, WORLD_H - 24), m: !!a[2] })),
        foods: obj.f.slice(0, 50).map(a => ({ x: clamp(+a[0], 20, WORLD_W - 20), y: clamp(+a[1], 20, WORLD_H - 20), s: !!a[2] })),
      });
      return true;
    } catch (e) { return false; }
  }

  // ---------- 18-Input Sensors ----------
  function rayCircleDist(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx, fy = oy - cy;
    const b = fx * dx + fy * dy;
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - c;
    if (disc < 0) return Infinity;
    const t = -b - Math.sqrt(disc);
    return t >= 0 ? t : Infinity;
  }
  function rayRectDist(ox, oy, dx, dy, rx, ry, rw, rh, maxLen) {
    let tmin = 0, tmax = maxLen;
    if (Math.abs(dx) < 1e-6) { if (ox < rx || ox > rx + rw) return Infinity; }
    else { let t1 = (rx - ox) / dx, t2 = (rx + rw - ox) / dx; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return Infinity; }
    if (Math.abs(dy) < 1e-6) { if (oy < ry || oy > ry + rh) return Infinity; }
    else { let t1 = (ry - oy) / dy, t2 = (ry + rh - oy) / dy; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return Infinity; }
    return tmin > 0 ? tmin : Infinity;
  }
  function nearestFoodFor(c) {
    let best = null, bestD = Infinity;
    for (const f of state.foods) {
      if (f.isPoison) continue;
      const d = Math.hypot(f.x - c.x, f.y - c.y);
      if (d < bestD) { bestD = d; best = f; }
    }
    return { food: best, dist: best ? bestD : 300 };
  }
  function nearestDangerFor(c) {
    let bestX = 0, bestY = 0, bestVx = 0, bestVy = 0, bestD = Infinity;
    if (c.x < bestD) { bestD = c.x; bestX = 0; bestY = c.y; }
    if (WORLD_W - c.x < bestD) { bestD = WORLD_W - c.x; bestX = WORLD_W; bestY = c.y; }
    if (c.y < bestD) { bestD = c.y; bestX = c.x; bestY = 0; }
    if (WORLD_H - c.y < bestD) { bestD = WORLD_H - c.y; bestX = c.x; bestY = WORLD_H; }
    for (const w of state.walls) {
      const nx = clamp(c.x, w.x, w.x + w.w), ny = clamp(c.y, w.y, w.y + w.h);
      const d = Math.hypot(c.x - nx, c.y - ny);
      if (d < bestD) { bestD = d; bestX = nx; bestY = ny; bestVx = 0; bestVy = 0; }
    }
    for (const h of state.hazards) {
      const d = Math.max(0, Math.hypot(h.x - c.x, h.y - c.y) - h.r);
      if (d < bestD) { bestD = d; bestX = h.x; bestY = h.y; bestVx = h.vx || 0; bestVy = h.vy || 0; }
    }
    for (const f of state.foods) {
      if (!f.isPoison) continue;
      const d = Math.max(0, Math.hypot(f.x - c.x, f.y - c.y) - f.r);
      if (d < bestD) { bestD = d; bestX = f.x; bestY = f.y; bestVx = 0; bestVy = 0; }
    }
    if (state.boss && state.boss.hp > 0) {
      const d = Math.max(0, Math.hypot(state.boss.x - c.x, state.boss.y - c.y) - state.boss.r);
      if (d < bestD) { bestD = d; bestX = state.boss.x; bestY = state.boss.y; bestVx = state.boss.vx; bestVy = state.boss.vy; }
    }
    return { x: bestX, y: bestY, vx: bestVx, vy: bestVy, dist: bestD };
  }

  function senseFor(c, recordRays = true) {
    const cur = new Float32Array(BASE_OBS);
    const maxLen = rayLen();
    if (recordRays) c.rays = [];

    for (let i = 0; i < RAY_ANGLES.length; i++) {
      const ang = c.angle + RAY_ANGLES[i];
      const dx = Math.cos(ang), dy = Math.sin(ang);
      let dangerD = maxLen;
      if (dx > 1e-5) dangerD = Math.min(dangerD, (WORLD_W - c.x) / dx);
      if (dx < -1e-5) dangerD = Math.min(dangerD, -c.x / dx);
      if (dy > 1e-5) dangerD = Math.min(dangerD, (WORLD_H - c.y) / dy);
      if (dy < -1e-5) dangerD = Math.min(dangerD, -c.y / dy);
      for (const w of state.walls) { const d = rayRectDist(c.x, c.y, dx, dy, w.x, w.y, w.w, w.h, maxLen); if (d < dangerD) dangerD = d; }
      for (const h of state.hazards) { const d = rayCircleDist(c.x, c.y, dx, dy, h.x, h.y, h.r + 5); if (d < dangerD) dangerD = d; }
      for (const f of state.foods) { if (f.isPoison) { const d = rayCircleDist(c.x, c.y, dx, dy, f.x, f.y, f.r + 5); if (d < dangerD) dangerD = d; } }
      if (state.boss && state.boss.hp > 0) { const d = rayCircleDist(c.x, c.y, dx, dy, state.boss.x, state.boss.y, state.boss.r + 6); if (d < dangerD) dangerD = d; }

      let foodD = maxLen;
      for (const f of state.foods) { if (!f.isPoison) { const d = rayCircleDist(c.x, c.y, dx, dy, f.x, f.y, f.r + 7); if (d < foodD && d < dangerD) foodD = d; } }

      cur[i] = foodD < maxLen ? Math.pow(1 - foodD / maxLen, 1.35) : 0;
      cur[7 + i] = dangerD < maxLen ? Math.pow(1 - dangerD / maxLen, 1.75) : 0;

      if (recordRays) {
        let hitType = 'none', hitDist = maxLen;
        if (foodD < dangerD && foodD < maxLen) { hitType = 'food'; hitDist = foodD; }
        else if (dangerD < maxLen) { hitType = 'danger'; hitDist = dangerD; }
        c.rays.push({ dx, dy, hitType, hitDist });
      }
    }

    // 14..15: Nearest food compass
    const nf = nearestFoodFor(c);
    if (nf.food) { const rel = Math.atan2(nf.food.y - c.y, nf.food.x - c.x) - c.angle; cur[14] = Math.sin(rel); cur[15] = Math.cos(rel); }

    // 16..17: Nearest danger flank compass
    const nd = nearestDangerFor(c);
    const dangerProx = Math.max(0, 1 - nd.dist / 150);
    if (dangerProx > 0.01) {
      const relD = Math.atan2(nd.y - c.y, nd.x - c.x) - c.angle;
      cur[16] = Math.sin(relD) * dangerProx;
      cur[17] = Math.cos(relD) * dangerProx;
    }

    // 18..19: Nearest moving enemy (virus/boss) velocity vector in creature's local frame
    let mDist = Infinity, mVx = 0, mVy = 0;
    for (const h of state.hazards) {
      if (!h.moving) continue;
      const d = Math.max(0, Math.hypot(h.x - c.x, h.y - c.y) - h.r);
      if (d < mDist) { mDist = d; mVx = h.vx; mVy = h.vy; }
    }
    if (state.boss && state.boss.hp > 0) {
      const d = Math.max(0, Math.hypot(state.boss.x - c.x, state.boss.y - c.y) - state.boss.r);
      if (d < mDist) { mDist = d; mVx = state.boss.vx; mVy = state.boss.vy; }
    }
    const velProx = Math.max(0, 1 - mDist / 260);
    if (velProx > 0.01) {
      const ca = Math.cos(-c.angle), sa = Math.sin(-c.angle);
      const localFwd = (mVx * ca - mVy * sa) / 2.5;
      const localSide = (mVx * sa + mVy * ca) / 2.5;
      cur[18] = clamp(localSide, -1, 1) * velProx;
      cur[19] = clamp(localFwd, -1, 1) * velProx;
    }

    // 20: Open-space corridor bias (left rays 0..2 vs right rays 4..6 danger difference)
    const leftDanger = (cur[7] + cur[8] + cur[9]) / 3;
    const rightDanger = (cur[11] + cur[12] + cur[13]) / 3;
    cur[20] = clamp(rightDanger - leftDanger, -1, 1); // + = left is more open, - = right is more open

    // 21: Predictive forward collision warning (projects creature + moving drones 18 ticks / 0.3s ahead)
    let ttcWarn = 0;
    const fdx = Math.cos(c.angle), fdy = Math.sin(c.angle);
    const spd = Math.max(2.2, Math.hypot(c.vx, c.vy));
    for (let step = 6; step <= 24; step += 6) {
      const px = c.x + fdx * spd * step;
      const py = c.y + fdy * spd * step;
      let hit = (px < 18 || px > WORLD_W - 18 || py < 18 || py > WORLD_H - 18);
      if (!hit) {
        for (const w of state.walls) {
          if (px > w.x - 14 && px < w.x + w.w + 14 && py > w.y - 14 && py < w.y + w.h + 14) { hit = true; break; }
        }
      }
      if (!hit) {
        for (const h of state.hazards) {
          const hx = h.moving ? h.x + h.vx * step : h.x;
          const hy = h.moving ? h.y + h.vy * step : h.y;
          if (Math.hypot(px - hx, py - hy) < h.r + 16) { hit = true; break; }
        }
      }
      if (hit) { ttcWarn = 1 - (step - 6) / 24; break; }
    }
    cur[21] = ttcWarn;

    // 2-Frame Temporal Memory Stack: [obs(t), obs(t-2)] (44 dims)
    if (!c.obsInit) {
      for (let k = 0; k < 3; k++) c.obsRing[k].set(cur);
      c.obsInit = true;
    }
    const prevIdx = (c.obsPtr + 1) % 3; // 2 steps ago (~0.13s memory)
    const stacked = new Float32Array(BASE_OBS * 2);
    stacked.set(cur, 0);
    stacked.set(c.obsRing[prevIdx], BASE_OBS);

    c.obsRing[c.obsPtr].set(cur);
    c.obsPtr = (c.obsPtr + 1) % 3;
    return stacked;
  }

  // ---------- FX ----------
  function addBurst(x, y, color, count = 10, speed = 3.5) {
    if (state.speed >= 8 && state.particles.length > 55) return;
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(0.8, speed);
      state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, decay: rand(0.028, 0.055), size: rand(2.5, 5), color });
    }
  }
  function addFloater(x, y, text, color) {
    if (state.speed >= 8 && state.floaters.length > 8) return;
    state.floaters.push({ x, y, text, color, life: 1, vy: -1.1 });
  }
  function addRing(x, y, color, maxR = 65) { state.rings.push({ x, y, r: 10, maxR, color, life: 1 }); }

  function checkEvolution() {
    const newLv = levelForEats(state.totalEats);
    if (newLv > state.evoLevel) {
      const oldMajor = Math.floor((state.evoLevel - 1) / 10);
      state.evoLevel = newLv;
      const info = getEvoInfo(newLv);
      state.evoTier = info.majorIdx;
      const c = state.creature;
      const isMajorForm = info.majorIdx > oldMajor || newLv === 100;
      addRing(c.x, c.y, info.color, isMajorForm ? 140 : 85);
      addBurst(c.x, c.y, info.color, isMajorForm ? 32 : 14, isMajorForm ? 5.5 : 3.5);
      addFloater(c.x, c.y - 26, isMajorForm ? `✨ 대진화! ${info.name}` : `▲ LEVEL UP! Lv.${newLv}`, info.color);
      Sound.evolve();
      saveBrain();
      if (isMajorForm) emit('evolved', info);
    }
  }

  // ---------- Trainer Actions ----------
  function isPureTower() { return getStage().mode === 'tower' && !state.tower.drill; }
  function praise() {
    if (getStage().mode === 'evo_lab' || isPureTower()) return;
    const c = state.creature;
    agent.injectHumanReward(3.5, 14);
    state.totalPraises++; state.windowReward += 3.5;
    progressMissions('praise', 1);
    c.mood = 1; c.moodTimer = 45;
    addRing(c.x, c.y, '#4ff4ff', 75); addBurst(c.x, c.y, '#4ff4ff', 14, 3.2);
    addFloater(c.x, c.y - 22, '칭찬 +3.5 ♥', '#4ff4ff');
    Sound.praise(); emit('stats');
  }
  function scold() {
    if (getStage().mode === 'evo_lab' || isPureTower()) return;
    const c = state.creature;
    agent.injectHumanReward(-4.0, 14);
    state.totalScolds++; state.windowReward -= 4.0;
    c.mood = -1; c.moodTimer = 45;
    addRing(c.x, c.y, '#ff4d6d', 75); addBurst(c.x, c.y, '#ff4d6d', 14, 3.2);
    addFloater(c.x, c.y - 22, '훈육 -4.0 !', '#ff4d6d');
    Sound.scold(); emit('stats');
  }
  function handleArenaClick(wx, wy, rightClick = false) {
    if (rightClick) { scold(); return; }
    if (getStage().mode !== 'sandbox') return;
    if (state.tool === 'food') { if (!pointInWall(wx, wy, 10)) { spawnFood(wx, wy, false); addRing(wx, wy, '#4ff4ff', 32); Sound.click(); } }
    else if (state.tool === 'hazard') { if (!pointInWall(wx, wy, 14) && Math.hypot(wx - state.creature.x, wy - state.creature.y) > 36) { spawnHazard(wx, wy, false); addRing(wx, wy, '#ff4d6d', 36); Sound.click(); } }
    else if (state.tool === 'wall') { if (Math.hypot(wx - state.creature.x, wy - state.creature.y) > 48) { spawnWallBlock(wx, wy); addRing(wx, wy, '#ff8fa3', 36); Sound.click(); } }
    else if (state.tool === 'erase') {
      state.foods = state.foods.filter(f => Math.hypot(f.x - wx, f.y - wy) > f.r + 18);
      state.hazards = state.hazards.filter(h => Math.hypot(h.x - wx, h.y - wy) > h.r + 18);
      state.walls = state.walls.filter(w => !(wx >= w.x - 10 && wx <= w.x + w.w + 10 && wy >= w.y - 10 && wy <= w.y + w.h + 10));
      Sound.click();
    }
  }

  // ---------- Movement Physics ----------
  function moveCreaturePhysics(c, isMain) {
    const agi = agilityMult();
    const act = c.lastAction;
    if (act === 5 && state.skills.dash > 0 && c.dashCd <= 0) {
      c.dashTimer = 14; c.dashCd = dashCooldownTicks();
      if (isMain) { addRing(c.x, c.y, '#ffd166', 44); addBurst(c.x, c.y, '#ffd166', 6, 2.5); }
    }
    if (c.dashTimer > 0) c.dashTimer--;
    if (c.dashCd > 0) c.dashCd--;

    const targetTurn = TURN_TARGETS[act] * agi;
    c.angVel += (targetTurn - c.angVel) * 0.42;
    c.angle += c.angVel;

    const dashBoost = c.dashTimer > 0 ? (1.65 + (state.skills.dash - 1) * 0.15) : 1.0;
    const turboBoost = hasMod('turbo') ? 1.32 : 1.0;
    const baseTargetSpd = (act === 5 ? SPEED_TARGETS[0] : SPEED_TARGETS[act]) * (0.95 + (agi - 1) * 0.65) * dashBoost * turboBoost;
    c.curSpeed += (baseTargetSpd - c.curSpeed) * 0.28;

    c.vx = Math.cos(c.angle) * c.curSpeed;
    c.vy = Math.sin(c.angle) * c.curSpeed;
    if (hasMod('gravity')) {
      const gx = WORLD_W * 0.5 - c.x, gy = WORLD_H * 0.5 - c.y;
      const gd = Math.hypot(gx, gy);
      if (gd > 26) { c.vx += (gx / gd) * 0.48; c.vy += (gy / gd) * 0.48; }
    }
    c.x += c.vx;
    c.y += c.vy;
    c.tailPhase += c.curSpeed * 0.13;
    if (c.invuln > 0) c.invuln--;
    if (c.moodTimer > 0) { c.moodTimer--; if (c.moodTimer === 0) c.mood = 0; }

    let hitWall = false;
    if (c.x < c.r) { c.x = c.r; c.angle = Math.atan2(Math.sin(c.angle), Math.abs(Math.cos(c.angle)) + 0.35); hitWall = true; }
    if (c.x > WORLD_W - c.r) { c.x = WORLD_W - c.r; c.angle = Math.atan2(Math.sin(c.angle), -Math.abs(Math.cos(c.angle)) - 0.35); hitWall = true; }
    if (c.y < c.r) { c.y = c.r; c.angle = Math.atan2(Math.abs(Math.sin(c.angle)) + 0.35, Math.cos(c.angle)); hitWall = true; }
    if (c.y > WORLD_H - c.r) { c.y = WORLD_H - c.r; c.angle = Math.atan2(-Math.abs(Math.sin(c.angle)) - 0.35, Math.cos(c.angle)); hitWall = true; }

    for (const w of state.walls) {
      const nx = clamp(c.x, w.x, w.x + w.w), ny = clamp(c.y, w.y, w.y + w.h);
      const dx = c.x - nx, dy = c.y - ny, d = Math.hypot(dx, dy);
      if (d < c.r) {
        const push = c.r - d + 0.8;
        if (d > 0.001) { c.x += (dx / d) * push; c.y += (dy / d) * push; } else c.y -= push;
        c.angle = Math.atan2(dy || -1, dx || 1);
        hitWall = true;
      }
    }

    const magR = magnetRadius();
    if (magR > 0 && isMain) {
      for (const f of state.foods) {
        if (f.isPoison) continue;
        const dx = c.x - f.x, dy = c.y - f.y, d = Math.hypot(dx, dy);
        if (d < magR && d > 1) { const pull = (1 - d / magR) * (1.3 + state.skills.magnet * 0.45); f.x += (dx / d) * pull; f.y += (dy / d) * pull; }
      }
    }

    if (state.tick % 2 === 0) {
      c.trail.push({ x: c.x, y: c.y, dash: c.dashTimer > 0 });
      if (c.trail.length > (isMain ? 28 : 14)) c.trail.shift();
    }
    return hitWall;
  }

  // ---------- Main Tick ----------
  function stepPhysics() {
    const stage = getStage();
    if (stage.mode === 'roguelike' && (state.rogue.pausedForRelic || state.rogue.over)) return;
    if (stage.mode === 'tower' && state.tower.over) return;
    if (stage.mode === 'survival' && state.surv.over) return;
    if (stage.mode === 'challenge' && state.challenge.result) return;

    state.tick++;

    // Update hazards (including homing Hunter drones!)
    for (const h of state.hazards) {
      h.rot += h.isHunter ? 0.09 : (h.moving ? 0.05 : 0.015);
      if (!h.moving) continue;
      if (h.isHunter && state.creature) {
        const tx = state.creature.x - h.x, ty = state.creature.y - h.y;
        const td = Math.hypot(tx, ty) || 1;
        const spd = h.hunterSpd || 1.45;
        h.vx += ((tx / td) * spd - h.vx) * 0.06;
        h.vy += ((ty / td) * spd - h.vy) * 0.06;
      }
      h.x += h.vx; h.y += h.vy;
      if (h.x < h.r + 8 || h.x > WORLD_W - h.r - 8) { h.vx *= -1; h.x = clamp(h.x, h.r + 8, WORLD_W - h.r - 8); }
      if (h.y < h.r + 8 || h.y > WORLD_H - h.r - 8) { h.vy *= -1; h.y = clamp(h.y, h.r + 8, WORLD_H - h.r - 8); }
      for (const w of state.walls) {
        const nx = clamp(h.x, w.x, w.x + w.w), ny = clamp(h.y, w.y, w.y + w.h);
        const dx = h.x - nx, dy = h.y - ny, d = Math.hypot(dx, dy);
        if (d < h.r && d > 0.001) { if (Math.abs(dx) > Math.abs(dy)) h.vx *= -1; else h.vy *= -1; h.x += (dx / d) * (h.r - d + 1); h.y += (dy / d) * (h.r - d + 1); }
      }
    }

    // Update Roguelike Boss
    if (state.boss && state.boss.hp > 0) {
      const b = state.boss;
      b.rot += 0.035;
      if (b.hitFlash > 0) b.hitFlash--;
      b.x += b.vx; b.y += b.vy;
      if (b.x < b.r + 30 || b.x > WORLD_W - b.r - 30) { b.vx *= -1; b.x = clamp(b.x, b.r + 30, WORLD_W - b.r - 30); }
      if (b.y < b.r + 30 || b.y > WORLD_H - b.r - 30) { b.vy *= -1; b.y = clamp(b.y, b.r + 30, WORLD_H - b.r - 30); }
    }

    for (const f of state.foods) f.pulse += 0.07;

    if (stage.mode === 'evo_lab') stepEvoLab(stage);
    else stepSingleCreature(stage);

    // Update FX
    for (let i = state.beams.length - 1; i >= 0; i--) { state.beams[i].life -= 0.07; if (state.beams[i].life <= 0) state.beams.splice(i, 1); }
    for (let i = state.particles.length - 1; i >= 0; i--) { const p = state.particles[i]; p.x += p.vx; p.y += p.vy; p.vx *= 0.93; p.vy *= 0.93; p.life -= p.decay; if (p.life <= 0) state.particles.splice(i, 1); }
    for (let i = state.floaters.length - 1; i >= 0; i--) { const fl = state.floaters[i]; fl.y += fl.vy; fl.life -= 0.022; if (fl.life <= 0) state.floaters.splice(i, 1); }
    for (let i = state.rings.length - 1; i >= 0; i--) { const r = state.rings[i]; r.r += (r.maxR - r.r) * 0.14; r.life -= 0.035; if (r.life <= 0) state.rings.splice(i, 1); }
  }

  function stepEvoLab(stage) {
    state.evoGenTicks++;
    let aliveCount = 0;
    const limit = allowedActions();
    for (const c of state.evoPop) {
      if (!c.alive) continue;
      aliveCount++;
      if (moveCreaturePhysics(c, false)) c.fitness -= 1.2;
      c.energy -= 0.065; c.fitness += 0.02;
      for (let i = state.foods.length - 1; i >= 0; i--) {
        const f = state.foods[i];
        if (Math.hypot(f.x - c.x, f.y - c.y) < c.r + f.r) {
          c.eats++; c.fitness += f.isSuper ? 16 : 9;
          c.energy = Math.min(100, c.energy + (f.isSuper ? 30 : 18));
          state.np += f.isSuper ? 2 : 1;
          addBurst(f.x, f.y, f.isSuper ? '#ffd166' : c.color, 7, 3);
          state.foods.splice(i, 1);
          if (state.foods.length < stage.foodCount) spawnFood();
        }
      }
      for (const h of state.hazards) {
        if (c.invuln <= 0 && Math.hypot(h.x - c.x, h.y - c.y) < c.r + h.r) {
          c.hits++; c.fitness -= 11; c.energy -= 25; c.invuln = 26;
          const dx = c.x - h.x, dy = c.y - h.y, d = Math.hypot(dx, dy) || 1;
          c.x = clamp(c.x + (dx / d) * 22, c.r, WORLD_W - c.r); c.y = clamp(c.y + (dy / d) * 22, c.r, WORLD_H - c.r);
          c.angle = Math.atan2(dy, dx);
          addBurst(h.x, h.y, '#ff4d6d', 8, 3);
        }
      }
      if (c.energy <= 0) { c.alive = false; addBurst(c.x, c.y, c.color, 10, 2.5); continue; }
      if (state.tick % 2 === 0) {
        const s = senseFor(c, false);
        const q = c.mlp.predict(s, false);
        let bestA = 0, bestV = -Infinity;
        for (let a = 0; a < limit; a++) if (q[a] > bestV) { bestV = q[a]; bestA = a; }
        c.lastAction = bestA;
      }
    }
    let bestC = null;
    for (const c of state.evoPop) { c.isChampion = false; if (c.alive && (!bestC || c.fitness > bestC.fitness)) bestC = c; }
    if (bestC) bestC.isChampion = true;
    if (aliveCount === 0 || state.evoGenTicks >= state.evoGenDuration) nextEvoGeneration();
  }

  function finishTowerRun(clearedAll, mainReason) {
    state.tower.over = true;
    state.tower.clearedAll = !!clearedAll;
    const reached = clearedAll ? 100 : state.tower.floor;
    if (reached > state.tower.bestFloor) state.tower.bestFloor = reached;
    saveBrain();
    if (clearedAll) Sound.clear(); else Sound.scold();
    const fr = state.tower.failReasons;
    const labels = {
      drone: '이동 드론 충돌', hunter: '헌터 추격 피격', firewall: '방화벽 충돌',
      poison: '독 데이터 섭취', boss: '보스 충돌', wall: '벽 충돌', timeout: '제한 시간 초과',
    };
    const breakdown = Object.keys(fr).filter(k => fr[k] > 0).map(k => `${labels[k]} ${fr[k]}회`);
    emit('towerEnd', {
      clearedAll: !!clearedAll,
      floor: state.tower.floor,
      bestFloor: state.tower.bestFloor,
      tier: getTowerTier(reached),
      reason: mainReason,
      breakdown,
      runNp: state.tower.runNp,
      nearMisses: state.tower.nearMisses,
      mods: state.activeMods.map(id => STAGE_MODIFIERS[id]),
    });
    if (!clearedAll) {
      evaluateCompanionSpeech('towerFail');
      if (state.autoCoach) {
        const failFl = state.tower.floor;
        setTimeout(() => {
          if (state.autoCoach && state.tower.over) {
            state.autoCoachTimer = 0;
            startTowerRun(failFl, true);
            speak(`🤖 [자율 학습] ${failFl}F 약점 특훈 자동 시작! 10초 동안 집중 복습하고 다시 도전할게요!`, 'focused', []);
          }
        }, 1800);
      }
    } else {
      speak('👑 주인님!! 도전의 탑 100층을 완전히 정복했어요!! 저 최고죠?! 🎉', 'excited', []);
    }
  }

  function handleDamageToMain(hx, hy, stepRRef, reasonKey = 'firewall') {
    const c = state.creature;
    const stage = getStage();
    c.invuln = 30;
    const dx = c.x - hx, dy = c.y - hy, d = Math.hypot(dx, dy) || 1;
    c.x = clamp(c.x + (dx / d) * 28, c.r, WORLD_W - c.r);
    c.y = clamp(c.y + (dy / d) * 28, c.r, WORLD_H - c.r);
    c.angle = Math.atan2(dy, dx);

    // Roguelike Shield absorbs hit!
    if (stage.mode === 'roguelike' && state.rogue.shield > 0) {
      state.rogue.shield--;
      addRing(c.x, c.y, '#4ff4ff', 65);
      addFloater(c.x, c.y - 16, '🛡 실드 방어!', '#4ff4ff');
      Sound.praise();
      return;
    }

    const pers = getPersonality();
    stepRRef.r -= 14.0 * pers.hazardMult;
    state.totalHits++; state.windowHits++;
    state.noHitSec = 0;
    state.nearMissCombo = 0;
    c.mood = -1; c.moodTimer = 30;
    addBurst(hx, hy, '#ff4d6d', 16, 4.2);
    addRing(hx, hy, '#ff4d6d', 52);
    addFloater(c.x, c.y - 14, `-${(14.0 * pers.hazardMult).toFixed(1)}`, '#ff4d6d');
    if (state.speed <= 3) Sound.hit();

    if (stage.mode === 'survival') c.energy = Math.max(0, c.energy - 22);
    if (stage.mode === 'challenge' && !state.challenge.result) state.challenge.hits++;
    if (stage.mode === 'tower' && !state.tower.drill) {
      if (state.tower.failReasons[reasonKey] !== undefined) state.tower.failReasons[reasonKey]++;
      state.tower.hp--;
      if (state.tower.hp <= 0) {
        finishTowerRun(false, '체력 고갈');
      }
    }
    if (stage.mode === 'roguelike') {
      state.rogue.hp--;
      if (state.rogue.hp <= 0) {
        state.rogue.over = true;
        if (state.rogue.floor > state.rogue.bestFloor) state.rogue.bestFloor = state.rogue.floor;
        saveBrain(); Sound.scold();
        emit('roguelikeEnd', { reason: '체력 고갈', floor: state.rogue.floor, runNp: state.rogue.runNp, relics: state.rogue.relics.length });
      }
    }
  }

  // ---------- AlphaZero-Lite 2-Stage S-Curve Lookahead + Self-Learning Instincts ----------
  const planScoresBuf = new Float32Array(6);
  const BRANCH_ACTS = [0, 3, 4]; // Stage 2: Straight / Sharp-Left / Sharp-Right (S-curve weave!)

  function evalTrajPoint(x, y, c, t, horizon, pers, inst, stateObj) {
    const decay = 1 - (t / (horizon + 8)) * 0.52;
    let score = 0;

    // 1. Arena border clearance (scaled by self-learned wallMargin!)
    const wMarg = 26 * inst.wallMargin;
    const borderD = Math.min(x - c.r, WORLD_W - c.r - x, y - c.r, WORLD_H - c.r - y);
    if (borderD <= 2) return { score: -26 * decay * pers.hazardMult * inst.wallMargin, dead: true, ate: false };
    if (borderD < wMarg) score -= (1 - borderD / wMarg) * 5.0 * decay * pers.hazardMult * inst.wallMargin;

    // 2. Walls clearance
    for (let wi = 0; wi < state.walls.length; wi++) {
      const w = state.walls[wi];
      const nx = clamp(x, w.x, w.x + w.w), ny = clamp(y, w.y, w.y + w.h);
      const wd = Math.hypot(x - nx, y - ny) - c.r;
      if (wd <= 2) return { score: -28 * decay * pers.hazardMult * inst.wallMargin, dead: true, ate: false };
      if (wd < wMarg) score -= (1 - wd / wMarg) * 5.6 * decay * pers.hazardMult * inst.wallMargin;
    }

    // 3. Hazards, Moving Drones, & Homing Hunters (scaled by self-learned droneCaution!)
    const dZone = 42 * inst.droneCaution;
    for (let hi = 0; hi < state.hazards.length; hi++) {
      const h = state.hazards[hi];
      let hx = h.x, hy = h.y;
      if (h.isHunter) {
        const tx = x - h.x, ty = y - h.y, td = Math.hypot(tx, ty) || 1;
        const hs = h.hunterSpd || 1.45;
        hx += (h.vx * 0.35 + (tx / td) * hs * 0.65) * t;
        hy += (h.vy * 0.35 + (ty / td) * hs * 0.65) * t;
      } else if (h.moving) {
        hx += h.vx * t; hy += h.vy * t;
      }
      const hd = Math.hypot(x - hx, y - hy) - (c.r + h.r);
      if (hd <= 9) return { score: -50 * decay * pers.hazardMult * inst.droneCaution, dead: true, ate: false };
      if (hd < dZone) score -= Math.pow(1 - hd / dZone, 1.55) * 12 * decay * pers.hazardMult * inst.droneCaution;
    }

    // 4. Boss collision prediction
    if (state.boss && state.boss.hp > 0) {
      const bx = state.boss.x + state.boss.vx * t;
      const by = state.boss.y + state.boss.vy * t;
      const bd = Math.hypot(x - bx, y - by) - (c.r + state.boss.r);
      if (bd <= 11) return { score: -52 * decay * pers.hazardMult * inst.droneCaution, dead: true, ate: false };
      if (bd < 48 * inst.droneCaution) score -= Math.pow(1 - bd / (48 * inst.droneCaution), 1.5) * 13 * decay * pers.hazardMult;
    }

    // 5. Telegraphed danger zones
    for (let zi = 0; zi < state.dangerZones.length; zi++) {
      const z = state.dangerZones[zi];
      if (z.t + t >= z.dur - 18) {
        const zd = Math.hypot(x - z.x, y - z.y) - (z.r + c.r);
        if (zd < 8) return { score: -38 * decay * pers.hazardMult, dead: true, ate: false };
      }
    }

    // 6. Food interception & Poison avoidance
    let ate = false;
    for (let fi = 0; fi < state.foods.length; fi++) {
      const f = state.foods[fi];
      const fd = Math.hypot(x - f.x, y - f.y) - (c.r + f.r);
      if (f.isPoison) {
        if (fd <= 9) return { score: -46 * decay * pers.hazardMult * inst.poisonFear, dead: true, ate: false };
        if (fd < 36 * inst.poisonFear) score -= (1 - fd / (36 * inst.poisonFear)) * 9 * decay * pers.hazardMult * inst.poisonFear;
      } else if (!stateObj.ateGood && fd <= 6) {
        score += (f.isSuper ? 28 : 17) * decay * pers.foodMult * inst.foodDrive;
        ate = true;
      }
    }
    return { score, dead: false, ate };
  }

  function computeLookaheadPlan(c, limit) {
    const mastery = clamp(Math.max(agent.trainSteps / 450, (state.evoLevel - 1) / 22), 0, 1);
    planScoresBuf.fill(0);
    if (mastery < 0.08) return null;

    const pers = getPersonality();
    const inst = state.instincts;
    const agi = agilityMult();
    const turboBoost = hasMod('turbo') ? 1.32 : 1.0;
    const gravOn = hasMod('gravity');
    const stage1End = 10;
    const horizon = Math.round(14 + mastery * 18); // up to 32 ticks (~0.53s) 2-stage S-curve!

    // Pick best reachable target food (prefer foods NOT blocked by a wall!)
    let targetFood = null, bestFoodScore = Infinity;
    for (let fi = 0; fi < state.foods.length; fi++) {
      const f = state.foods[fi];
      if (f.isPoison) continue;
      const fd = Math.hypot(f.x - c.x, f.y - c.y);
      let blocked = false;
      if (state.walls.length && fd > 1) {
        const dx = (f.x - c.x) / fd, dy = (f.y - c.y) / fd;
        for (let wi = 0; wi < state.walls.length; wi++) {
          const w = state.walls[wi];
          if (rayRectDist(c.x, c.y, dx, dy, w.x, w.y, w.w, w.h, fd) < fd - 8) { blocked = true; break; }
        }
      }
      const effDist = (blocked ? fd + 260 : fd) * (f.isSuper ? 0.76 : 1.0);
      if (effDist < bestFoodScore) { bestFoodScore = effDist; targetFood = f; }
    }
    const initFoodDist = targetFood ? Math.hypot(targetFood.x - c.x, targetFood.y - c.y) : 300;
    const stepSim = (st, actStep) => {
      const targetTurn = TURN_TARGETS[actStep] * agi;
      st.angVel += (targetTurn - st.angVel) * 0.42;
      st.ang += st.angVel;
      const dashBoost = st.dashT > 0 ? (1.65 + (state.skills.dash - 1) * 0.15) : 1.0;
      if (st.dashT > 0) st.dashT--;
      const tgtSpd = (actStep === 5 ? SPEED_TARGETS[0] : SPEED_TARGETS[actStep]) * (0.95 + (agi - 1) * 0.65) * dashBoost * turboBoost;
      st.spd += (tgtSpd - st.spd) * 0.28;
      let vx = Math.cos(st.ang) * st.spd, vy = Math.sin(st.ang) * st.spd;
      if (gravOn) {
        const gx = WORLD_W * 0.5 - st.x, gy = WORLD_H * 0.5 - st.y, gd = Math.hypot(gx, gy);
        if (gd > 26) { vx += (gx / gd) * 0.48; vy += (gy / gd) * 0.48; }
      }
      st.x += vx; st.y += vy;
    };

    for (let a = 0; a < limit; a++) {
      const s1 = {
        x: c.x, y: c.y, ang: c.angle, angVel: c.angVel, spd: c.curSpeed,
        dashT: (a === 5 && state.skills.dash > 0 && c.dashCd <= 0) ? 14 : c.dashTimer,
        ateGood: false,
      };
      let baseScore = 0, dead1 = false;
      for (let t = 1; t <= stage1End; t++) {
        stepSim(s1, a);
        if (t % 2 !== 0) continue;
        const ev = evalTrajPoint(s1.x, s1.y, c, t, horizon, pers, inst, s1);
        baseScore += ev.score;
        if (ev.ate) s1.ateGood = true;
        if (ev.dead) { dead1 = true; break; }
      }

      let bestTotal = baseScore;
      if (!dead1 && horizon > stage1End) {
        // Stage 2: Branch into 3 follow-up maneuvers (S-curve weave!) and take BEST!
        bestTotal = -Infinity;
        const branches = state.speed >= 16 ? [0] : BRANCH_ACTS;
        for (let bi = 0; bi < branches.length; bi++) {
          const bAct = branches[bi];
          const s2 = { x: s1.x, y: s1.y, ang: s1.ang, angVel: s1.angVel, spd: s1.spd, dashT: s1.dashT, ateGood: s1.ateGood };
          let bScore = baseScore, dead2 = false;
          for (let t = stage1End + 1; t <= horizon; t++) {
            stepSim(s2, t <= stage1End + 8 ? bAct : 0);
            if (t % 3 !== 0) continue;
            const ev = evalTrajPoint(s2.x, s2.y, c, t, horizon, pers, inst, s2);
            bScore += ev.score;
            if (ev.ate) s2.ateGood = true;
            if (ev.dead) { dead2 = true; break; }
          }
          if (!dead2 && targetFood) {
            const endDist = Math.hypot(targetFood.x - s2.x, targetFood.y - s2.y);
            bScore += (initFoodDist - endDist) * 0.10 * pers.foodMult * inst.foodDrive;
          }
          if (bScore > bestTotal) bestTotal = bScore;
        }
      }
      if (a === 0) bestTotal += 0.35;
      planScoresBuf[a] = bestTotal * mastery;
    }
    return planScoresBuf;
  }

  // ---------- Autonomous Self-Reflection & Companion Speech Engine ----------
  function speak(text, mood = 'happy', actions = []) {
    state.lastSpeech = { text, mood, actions, tick: state.tick };
    state.lastSpeechTick = state.tick;
    emit('aiSpeak', state.lastSpeech);
  }

  function selfReflect(source = 'periodic', failSummary = null) {
    const inst = state.instincts;
    inst.reflections++;
    const notes = [];

    if (failSummary) {
      if (failSummary.wall >= 3) {
        inst.wallMargin = clamp(inst.wallMargin + 0.10, 0.8, 2.0);
        notes.push(`벽 안전거리 +10% (×${inst.wallMargin.toFixed(2)})`);
      }
      if ((failSummary.drone || 0) + (failSummary.hunter || 0) + (failSummary.firewall || 0) >= 2) {
        inst.droneCaution = clamp(inst.droneCaution + 0.10, 0.8, 2.0);
        notes.push(`위험 회피 본능 +10% (×${inst.droneCaution.toFixed(2)})`);
      }
      if (failSummary.poison > 0) {
        inst.poisonFear = clamp(inst.poisonFear + 0.15, 0.8, 2.2);
        notes.push(`독 경계심 +15% (×${inst.poisonFear.toFixed(2)})`);
      }
      if (failSummary.timeout > 0) {
        inst.foodDrive = clamp(inst.foodDrive + 0.12, 0.8, 2.0);
        inst.wallMargin = clamp(inst.wallMargin - 0.04, 0.8, 2.0);
        notes.push(`먹이 추적력 +12% (×${inst.foodDrive.toFixed(2)})`);
      }
      // Focused PER mistake replay right after failure!
      const limit = allowedActions();
      for (let k = 0; k < 8; k++) agent.train(true, limit);
      saveBrain();
    } else if (state.windowHits > 3) {
      inst.droneCaution = clamp(inst.droneCaution + 0.04, 0.8, 2.0);
      notes.push(`자가 복습으로 회피 본능 소폭 강화 (×${inst.droneCaution.toFixed(2)})`);
    } else if (state.windowEats >= 12 && state.windowHits === 0) {
      inst.foodDrive = clamp(inst.foodDrive + 0.03, 0.8, 2.0);
    }
    return notes;
  }

  function evaluateCompanionSpeech(trigger = 'idle') {
    const stage = getStage();
    const iqInfo = computeIQ();
    const minGap = trigger === 'idle' ? 540 : 120; // ~9s between idle chatter
    if (trigger === 'idle' && state.tick - state.lastSpeechTick < minGap) return;

    if (trigger === 'nearmiss' && state.nearMissCombo >= 2) {
      speak(
        `주인님! 방금 아슬아슬하게 ${state.nearMissCombo}연속 회피한 거 보셨어요?! 저 잘했죠? 간식 하나만 주세요~ 🍬`,
        'excited',
        [
          { label: '🍬 간식 주기', act: 'snack' },
          { label: '♥ 칭찬하기', act: 'praise' },
        ]
      );
      return;
    }

    if (trigger === 'towerFail') {
      const fl = state.tower.floor;
      const notes = selfReflect('towerFail', state.tower.failReasons);
      const noteTxt = notes.length ? ` 방금 혼자 복습해서 [${notes[0]}] 조정했어요!` : ' 방금 실수 장면을 8번 집중 복습했어요!';
      speak(
        `으악, ${fl}층에서 막혔어요… 😥${noteTxt} ${fl}층 패턴만 집중 특훈해 보고 싶어요!`,
        'determined',
        [
          { label: `🏋️ ${fl}F 집중 특훈하자!`, act: 'towerDrill', arg: fl },
          { label: '🗼 바로 다시 도전!', act: 'towerStart' },
        ]
      );
      return;
    }

    if (trigger === 'evolve') {
      const info = getEvoInfo(state.evoLevel);
      speak(
        `우와! Lv.${state.evoLevel} [${info.name}]로 성장했어요! ✨ 지금 바로 도전의 탑 가서 얼마나 강해졌는지 시험해 보고 싶어요!`,
        'excited',
        [{ label: '🗼 도전의 탑 가자!', act: 'towerStart' }]
      );
      return;
    }

    // Idle state-driven requests!
    const canBuySkill = SKILLS.find(s => {
      const lv = state.skills[s.id] || 0;
      return lv < s.max && state.np >= s.costs[lv];
    });

    if (stage.mode === 'sandbox' && iqInfo.avoidance >= 82 && Math.random() < 0.45) {
      speak(
        `주인님, 지금 회피율 ${iqInfo.avoidance}%에 자가 반성 ${state.instincts.reflections}회 완료했어요! 이제 도전의 탑 올라가서 최고 기록(${state.tower.bestFloor}F) 깨보고 싶어요!`,
        'confident',
        [
          { label: '🗼 도전의 탑 출발!', act: 'towerStart' },
          { label: '🧬 진화 실험실 가자', act: 'evoLab' },
        ]
      );
    } else if (canBuySkill && Math.random() < 0.4) {
      speak(
        `NP가 ${state.np.toLocaleString()}이나 모였어요! [${canBuySkill.icon} ${canBuySkill.name}] 스킬 올려주시면 훨씬 날렵하게 움직일 수 있어요!`,
        'curious',
        [{ label: '⚡ 스킬 탭 열기', act: 'openSkills' }]
      );
    } else if (stage.mode === 'tower' && state.tower.drill) {
      speak(
        `${state.tower.floor}층 패턴 몸에 익히는 중이에요! 🧠 (자가 반성 ${state.instincts.reflections}회) 준비되시면 탑에 다시 도전할게요!`,
        'focused',
        [{ label: '🗼 지금 탑 재도전!', act: 'towerStart' }]
      );
    } else if (stage.mode === 'sandbox') {
      const ideas = [
        {
          text: '자유 훈련장은 이제 슬슬 익숙해졌어요! 장애물을 더 놓아주시거나 무한 서바이벌에서 훈련하고 싶어요 🔥',
          actions: [{ label: '🔥 무한 서바이벌', act: 'survival' }, { label: '🧬 진화 실험실', act: 'evoLab' }],
        },
        {
          text: `방금 혼자 궤적을 분석해서 코너링 본능(×${state.instincts.wallMargin.toFixed(2)})을 다듬고 있어요. 잘할 때 칭찬해 주시면 더 빨리 배워요! ♥`,
          actions: [{ label: '♥ 칭찬하기', act: 'praise' }, { label: '🍬 황금 간식', act: 'snack' }],
        },
      ];
      const pick = ideas[Math.floor(Math.random() * ideas.length)];
      speak(pick.text, 'happy', pick.actions);
    }
  }

  function setAutoCoach(on) {
    state.autoCoach = !!on;
    state.autoCoachTimer = 0;
    if (state.autoCoach) {
      speak('🤖 자율 학습 모드 ON! 이제 막히는 층이 있으면 제가 알아서 특훈하고 복습한 뒤 다시 도전할게요!', 'excited', []);
    } else {
      speak('자율 학습을 껐어요. 주인님이 원하시는 모드로 직접 훈련시켜 주세요!', 'happy', []);
    }
    emit('stats');
  }

  function stepSingleCreature(stage) {
    const c = state.creature;
    const pers = getPersonality();
    if (state.snackCd > 0) state.snackCd--;
    if (state.nearMissCd > 0) state.nearMissCd--;
    if (state.thoughtTimer > 0) state.thoughtTimer--;
    state.noHitSec += 1 / 60;
    if (state.tick % 60 === 0) {
      progressMissions('nohit', Math.floor(state.noHitSec), true);
      checkAchievements();
    }

    const hitWall = moveCreaturePhysics(c, true);
    const stepRRef = { r: -0.012 };

    if (hitWall) {
      stepRRef.r -= 2.4 * pers.hazardMult;
      addBurst(c.x, c.y, '#ff8fa3', 4, 2);
      if (stage.mode === 'tower' && !state.tower.drill) state.tower.failReasons.wall++;
    }

    // Proximity penalty + NEAR MISS spectacle detector!
    let closestThreatD = Infinity;
    let closestThreatIsMoving = false;
    for (const h of state.hazards) {
      const d = Math.hypot(h.x - c.x, h.y - c.y) - (c.r + h.r);
      if (d < closestThreatD) { closestThreatD = d; closestThreatIsMoving = h.moving; }
      if (d < 24 && d > 0) stepRRef.r -= 0.085 * pers.proxMult * (1 - d / 24);
    }
    if (closestThreatD > 1.5 && closestThreatD < 21 && c.invuln <= 0 && state.nearMissCd <= 0 && c.curSpeed > 2.2) {
      state.nearMissCd = 48;
      state.nearMissCombo++;
      state.np += 1;
      if (stage.mode === 'tower') { state.tower.nearMisses++; state.tower.runNp += 1; }
      if (stage.mode === 'survival') state.surv.score += 15 * Math.min(5, state.nearMissCombo);
      addRing(c.x, c.y, '#72efdd', 48);
      addFloater(c.x, c.y - 24, `✨ NEAR MISS ×${state.nearMissCombo}!`, '#72efdd');
      state.thought = '⚡ 아슬아슬 회피!';
      state.thoughtColor = '#72efdd';
      state.thoughtTimer = 38;
      if (state.nearMissCombo >= 2) evaluateCompanionSpeech('nearmiss');
    }

    const nf = nearestFoodFor(c);
    const deltaDist = c.prevFoodDist - nf.dist;
    if (Math.abs(deltaDist) < 45) stepRRef.r += deltaDist * 0.042 * pers.approachMult;
    c.prevFoodDist = nf.dist;

    // Food & Poison Data collision
    for (let i = state.foods.length - 1; i >= 0; i--) {
      const f = state.foods[i];
      if (Math.hypot(f.x - c.x, f.y - c.y) < c.r + f.r) {
        if (f.isPoison) {
          addBurst(f.x, f.y, '#c77dff', 18, 4.2);
          addFloater(f.x, f.y - 12, '☠ 독 데이터!', '#c77dff');
          handleDamageToMain(f.x, f.y, stepRRef, 'poison');
          state.foods.splice(i, 1);
          if (hasMod('poison')) spawnFood(undefined, undefined, false, true);
          if (state.rogue.over || state.tower.over) return;
          continue;
        }

        const rVal = (f.isSuper ? 9.5 : 5.5) * pers.foodMult;
        stepRRef.r += rVal;
        state.totalEats++; state.windowEats++;
        progressMissions('eat', 1);
        const npGain = (f.isSuper ? 3 : 1) * (relicCount('goldalgo') > 0 ? 2 : 1);
        state.np += npGain;
        if (stage.mode === 'roguelike') state.rogue.runNp += npGain;
        if (stage.mode === 'tower') state.tower.runNp += npGain;

        c.mood = 1; c.moodTimer = 22;
        addBurst(f.x, f.y, f.isSuper ? '#ffd166' : '#4ff4ff', f.isSuper ? 18 : 11, 3.8);
        addFloater(f.x, f.y - 10, f.isSuper ? `+${rVal.toFixed(0)} ★` : `+${rVal.toFixed(0)}`, f.isSuper ? '#ffd166' : '#4ff4ff');
        if (state.speed <= 3) { if (f.isSuper) Sound.eatSuper(); else Sound.eat(); }

        if (relicCount('shockwave') > 0) {
          addRing(c.x, c.y, '#ffd166', 140);
          for (const h of state.hazards) {
            const dx = h.x - c.x, dy = h.y - c.y, d = Math.hypot(dx, dy);
            if (d < 150 && d > 1) {
              h.x = clamp(h.x + (dx / d) * 42, h.r + 10, WORLD_W - h.r - 10);
              h.y = clamp(h.y + (dy / d) * 42, h.r + 10, WORLD_H - h.r - 10);
            }
          }
        }

        if (stage.mode === 'survival') {
          c.energy = Math.min(100, c.energy + (f.isSuper ? 34 : 18));
          state.surv.score += f.isSuper ? 30 : 10;
          if (state.surv.score > state.surv.bestScore) state.surv.bestScore = state.surv.score;
        }
        if (stage.mode === 'challenge' && !state.challenge.result) state.challenge.eats++;
        if (stage.mode === 'roguelike' || stage.mode === 'tower') {
          const dmg = f.isSuper ? 2 : 1;
          if (stage.mode === 'roguelike') state.rogue.eats += dmg;
          else state.tower.eats += dmg;
          if (state.boss && state.boss.hp > 0) {
            state.boss.hp = Math.max(0, state.boss.hp - dmg);
            state.boss.hitFlash = 10;
            state.beams.push({ x1: c.x, y1: c.y, x2: state.boss.x, y2: state.boss.y, life: 1 });
            addBurst(state.boss.x, state.boss.y, '#ffd166', 14, 4.5);
          }
        }

        state.foods.splice(i, 1);
        const normalFoodCount = state.foods.filter(x => !x.isPoison).length;
        if (normalFoodCount < stage.foodCount) spawnFood();
        c.prevFoodDist = nearestFoodFor(c).dist;
        checkEvolution();
      }
    }

    // Hazard & Boss collision
    for (const h of state.hazards) {
      if (c.invuln <= 0 && Math.hypot(h.x - c.x, h.y - c.y) < c.r + h.r) {
        const rk = h.isHunter ? 'hunter' : (h.moving ? 'drone' : 'firewall');
        handleDamageToMain(h.x, h.y, stepRRef, rk);
        if (state.rogue.over || state.tower.over) return;
      }
    }
    if (state.boss && state.boss.hp > 0 && c.invuln <= 0 && Math.hypot(state.boss.x - c.x, state.boss.y - c.y) < c.r + state.boss.r) {
      handleDamageToMain(state.boss.x, state.boss.y, stepRRef, 'boss');
      if (state.rogue.over || state.tower.over) return;
    }

    // 100F Challenge Tower Floor Clear / Timeout / Drill Loop
    if (stage.mode === 'tower' && !state.tower.over) {
      const cleared = state.boss ? state.boss.hp <= 0 : state.tower.eats >= state.tower.goal;
      if (state.tower.drill) {
        if (cleared) {
          addFloater(WORLD_W / 2, 136, `🏋️ ${state.tower.floor}F 패턴 클리어! 반복 특훈 계속…`, '#7cff8a');
          Sound.praise();
          setupTowerFloor(state.tower.floor, true);
          return;
        }
      } else {
        state.tower.timeLeft -= 1 / 60;
        if (cleared) {
          if (state.boss) addBurst(state.boss.x, state.boss.y, '#ffd166', 40, 6);
          const bonusNp = 5 + Math.floor(state.tower.floor / 2);
          state.np += bonusNp;
          state.tower.runNp += bonusNp;
          if (state.tower.floor > state.tower.bestFloor) state.tower.bestFloor = state.tower.floor;
          progressMissions('floor', 1);
          checkAchievements();
          if (state.tower.floor >= 100) {
            finishTowerRun(true, '100층 완전 정복!');
          } else {
            Sound.eatSuper();
            setupTowerFloor(state.tower.floor + 1, false);
          }
          return;
        }
        if (state.tower.timeLeft <= 0) {
          state.tower.timeLeft = 0;
          state.tower.failReasons.timeout++;
          finishTowerRun(false, '제한 시간 초과');
          return;
        }
      }
    }

    // Roguelike Floor Clear / Timeout check
    if (stage.mode === 'roguelike' && !state.rogue.pausedForRelic && !state.rogue.over) {
      state.rogue.timeLeft -= 1 / 60;
      const cleared = state.boss ? state.boss.hp <= 0 : state.rogue.eats >= state.rogue.goal;
      if (cleared) {
        if (state.boss) addBurst(state.boss.x, state.boss.y, '#ff4d6d', 40, 6);
        progressMissions('floor', 1);
        offerRelicChoices();
        checkAchievements();
        return;
      }
      if (state.rogue.timeLeft <= 0) {
        state.rogue.timeLeft = 0;
        state.rogue.over = true;
        if (state.rogue.floor > state.rogue.bestFloor) state.rogue.bestFloor = state.rogue.floor;
        saveBrain(); Sound.scold();
        emit('roguelikeEnd', { reason: '제한 시간 초과', floor: state.rogue.floor, runNp: state.rogue.runNp, relics: state.rogue.relics.length });
        return;
      }
    }

    // Wave-Escalating Survival Mode (Dynamic Morphing Maps + Modifiers + Telegraphed Danger Zones!)
    if (stage.mode === 'survival') {
      state.surv.time += 1 / 60;
      state.surv.waveTimer += 1 / 60;
      if (state.surv.time > state.surv.bestTime) state.surv.bestTime = state.surv.time;

      if (state.ghostTimer > 0) {
        state.ghostTimer--;
        if (state.ghostTimer === 0 && state.ghostWalls.length) {
          state.walls = state.ghostWalls.map(w => ({ ...w }));
          state.ghostWalls = [];
          for (const w of state.walls) {
            if (c.x >= w.x - c.r && c.x <= w.x + w.w + c.r && c.y >= w.y - c.r && c.y <= w.y + w.h + c.r) {
              c.y = w.y - c.r - 8;
            }
          }
          Sound.hit();
        }
      }

      if (state.surv.wave >= 3 && state.tick % Math.max(110, 220 - state.surv.wave * 15) === 0 && state.dangerZones.length < 3) {
        const pos = findFreePos(80, 30);
        state.dangerZones.push({ x: pos.x, y: pos.y, r: 58, t: 0, dur: 115 });
      }
      for (let i = state.dangerZones.length - 1; i >= 0; i--) {
        const z = state.dangerZones[i];
        z.t++;
        if (z.t >= z.dur) {
          addRing(z.x, z.y, '#ff4d6d', z.r * 1.35);
          addBurst(z.x, z.y, '#ff4d6d', 16, 4.5);
          if (c.invuln <= 0 && Math.hypot(c.x - z.x, c.y - z.y) < z.r + c.r * 0.6) {
            handleDamageToMain(z.x, z.y, stepRRef, 'firewall');
          }
          state.dangerZones.splice(i, 1);
        }
      }

      if (state.surv.waveTimer >= 15) {
        state.surv.waveTimer = 0;
        state.surv.wave++;
        if (state.surv.wave > state.surv.bestWave) state.surv.bestWave = state.surv.wave;
        state.surv.score += 50;
        if (state.surv.score > state.surv.bestScore) state.surv.bestScore = state.surv.score;
        if (state.hazards.length < 13) spawnHazard(undefined, undefined, true, 1 + state.surv.wave * 0.06);

        // Rotate Stage Modifier from Wave 2+!
        const modId = MOD_POOL[(state.surv.wave - 2) % MOD_POOL.length];
        state.activeMods = [modId];
        if (modId === 'poison' && state.foods.filter(x => x.isPoison).length < 3) {
          spawnFood(undefined, undefined, false, true);
          spawnFood(undefined, undefined, false, true);
        }
        if (modId === 'hunter' && !state.hazards.some(h => h.isHunter)) {
          spawnHazard(undefined, undefined, true, 1.1, true);
        }

        const layoutIdx = Math.min(SURV_LAYOUTS.length - 1, (state.surv.wave - 1) % SURV_LAYOUTS.length);
        const layout = SURV_LAYOUTS[layoutIdx];
        if (layout.walls.length > 0) {
          state.ghostWalls = layout.walls.map(w => ({ ...w }));
          state.ghostTimer = 120;
        } else {
          state.walls = [];
          state.ghostWalls = [];
        }

        const mObj = STAGE_MODIFIERS[modId];
        if (state.surv.wave % 3 === 0) {
          for (let k = 0; k < 5; k++) spawnFood(undefined, undefined, k < 2);
          addFloater(WORLD_W / 2, 108, `⚡ WAVE ${state.surv.wave} [${layout.name}] · ${mObj.icon} ${mObj.name}!`, '#ffd166');
          Sound.eatSuper();
        } else {
          addFloater(WORLD_W / 2, 108, `🔥 WAVE ${state.surv.wave} [${layout.name}] · ${mObj.icon} ${mObj.name}`, '#ff4d6d');
          Sound.praise();
        }
      }

      const drain = energyDrainRate() * (c.dashTimer > 0 ? 1.45 : 1.0);
      c.energy = Math.max(0, c.energy - drain);
      if (c.energy <= 0) {
        stepRRef.r -= 10;
        state.surv.over = true;
        addBurst(c.x, c.y, '#ff4d6d', 28, 5);
        saveBrain(); Sound.scold();
        emit('survivalEnd', { time: state.surv.time, wave: state.surv.wave, score: state.surv.score, bestTime: state.surv.bestTime, bestWave: state.surv.bestWave });
      }
    }

    if (stage.mode === 'sandbox' && state.foods.filter(x => !x.isPoison).length < 3) spawnFood();

    state.accumReward += stepRRef.r;
    state.windowReward += stepRRef.r;
    state.windowTicks++;

    // 30Hz RL Decision: AlphaZero-Lite Dueling DQN + Tactical Trajectory Lookahead!
    state.decisionStep++;
    if (state.decisionStep >= 2) {
      state.decisionStep = 0;
      const limit = allowedActions();
      const pureTower = isPureTower();
      const nextState = senseFor(c, true);

      if (!pureTower) {
        agent.remember(c.lastState, c.lastAction, state.accumReward, nextState, state.surv.over);
        const trainDiv = state.speed >= 16 ? 8 : (state.speed >= 8 ? 4 : 2);
        if (agent.totalSteps % trainDiv === 0) {
          agent.train(false, limit);
          progressMissions('train', 1);
        }
      }
      c.lastState.set(nextState);
      const planBonus = computeLookaheadPlan(c, limit);
      c.lastAction = agent.act(nextState, limit, pureTower, planBonus);
      state.accumReward = 0;

      // Update live AI Thought Bubble from real sensors & action!
      if (state.thoughtTimer <= 0 && state.speed <= 8) {
        if (c.dashTimer > 0) { state.thought = '⚡ 대시 돌파!'; state.thoughtColor = '#ffd166'; }
        else if (nextState[21] > 0.45) { state.thought = closestThreatIsMoving ? '⚠ 드론 회피!' : '↪ 장애물 우회'; state.thoughtColor = '#ff6b9d'; }
        else if (hasMod('poison') && state.foods.some(f => f.isPoison && Math.hypot(f.x - c.x, f.y - c.y) < 75)) { state.thought = '☠ 독 회피!'; state.thoughtColor = '#c77dff'; }
        else if (nf.food && nf.food.isSuper && nf.dist < 180) { state.thought = '✦ 황금 포착!'; state.thoughtColor = '#ffd166'; }
        else if (Math.abs(nextState[20]) > 0.35) { state.thought = '🧭 통로 탐색'; state.thoughtColor = '#72efdd'; }
        else { state.thought = '🎯 데이터 사냥'; state.thoughtColor = '#4ff4ff'; }
        state.thoughtTimer = 26;
      }
    }

    // Autonomous Drill -> Tower auto-rechallenge loop!
    if (state.autoCoach && stage.mode === 'tower' && state.tower.drill) {
      state.autoCoachTimer++;
      if (state.autoCoachTimer >= 600) {
        state.autoCoachTimer = 0;
        selfReflect('autoDrill');
        startTowerRun(1, false);
        speak(`🤖 [자율 학습] 특훈 완료! (자가 반성 ${state.instincts.reflections}회) 이제 1층부터 다시 돌파해 볼게요! 🗼`, 'confident', []);
        return;
      }
    }

    if (state.windowTicks >= 180) {
      state.history.push({ reward: +(state.windowReward / 3).toFixed(2), eats: state.windowEats, hits: state.windowHits });
      if (state.history.length > 50) state.history.shift();
      if (state.history.length % 4 === 0 && !isPureTower()) selfReflect('periodic');
      evaluateCompanionSpeech('idle');
      state.windowReward = 0; state.windowEats = 0; state.windowHits = 0; state.windowTicks = 0;
      emit('history');
    }

    if (state.challenge.active && !state.challenge.result) {
      state.challenge.timeLeft -= 1 / 60;
      if (state.challenge.hits > stage.maxHits) { state.challenge.result = 'fail'; Sound.scold(); emit('challengeEnd', { passed: false, reason: '충돌 횟수 초과', stage }); }
      else if (state.challenge.eats >= stage.goalEats) { state.challenge.result = 'pass'; state.clearedStages[stage.id] = true; state.np += 15; saveBrain(); Sound.clear(); emit('challengeEnd', { passed: true, reason: '목표 달성! (+15 NP)', stage }); }
      else if (state.challenge.timeLeft <= 0) { state.challenge.timeLeft = 0; state.challenge.result = 'fail'; Sound.scold(); emit('challengeEnd', { passed: false, reason: '시간 초과', stage }); }
    }
  }

  // ---------- Render Arena (v7 Clean 100-Level Graphics) ----------
  function renderArena(ctx) {
    const stage = getStage();
    CreatureRenderer.drawBackdrop(ctx, WORLD_W, WORLD_H, stage.mode, state.tick);

    for (const z of state.dangerZones) CreatureRenderer.drawDangerZone(ctx, z);
    // Gravity modifier vortex rings at arena center
    if (hasMod('gravity')) {
      ctx.save();
      const cx = WORLD_W * 0.5, cy = WORLD_H * 0.5;
      for (let k = 0; k < 3; k++) {
        const r = ((180 - ((state.tick * 1.4 + k * 60) % 180)) + 20);
        ctx.globalAlpha = Math.max(0.04, (1 - r / 200) * 0.22);
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    for (const gw of state.ghostWalls) CreatureRenderer.drawWall(ctx, gw, true);
    for (const w of state.walls) CreatureRenderer.drawWall(ctx, w, false);

    for (const bm of state.beams) {
      ctx.save(); ctx.globalAlpha = Math.max(0, bm.life);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4 * bm.life;
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
      ctx.restore();
    }

    for (const r of state.rings) {
      ctx.save(); ctx.globalAlpha = Math.max(0, r.life * 0.7); ctx.strokeStyle = r.color; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }

    for (const f of state.foods) {
      if (f.isPoison) {
        ctx.save();
        ctx.translate(f.x, f.y);
        const s = 1 + Math.sin(f.pulse + state.tick * 0.08) * 0.14;
        ctx.scale(s, s);
        ctx.fillStyle = 'rgba(199, 125, 255, 0.22)';
        ctx.beginPath(); ctx.arc(0, 0, f.r * 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#a855f7';
        ctx.strokeStyle = '#e9d5ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + state.tick * 0.03;
          const rr = k % 2 === 0 ? f.r : f.r * 0.58;
          if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '700 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('☠', 0, 1);
        ctx.restore();
      } else {
        CreatureRenderer.drawFood(ctx, f);
      }
    }

    for (const h of state.hazards) {
      if (h.isHunter && state.creature) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 45, 85, 0.24)';
        ctx.setLineDash([4, 6]);
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(state.creature.x, state.creature.y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255, 45, 85, 0.18)';
        ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 7, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      CreatureRenderer.drawHazard(ctx, h, state.showRays);
    }

    if (state.boss && state.boss.hp > 0) CreatureRenderer.drawBoss(ctx, state.boss);

    if (stage.mode === 'evo_lab') {
      for (const c of state.evoPop) {
        if (!c.alive) continue;
        const popLv = c.isChampion ? Math.max(21, state.evoLevel) : Math.min(30, state.evoLevel);
        const popInfo = getEvoInfo(popLv);
        CreatureRenderer.draw(ctx, c, popInfo.majorIdx, c.color, { showCrown: c.isChampion, showEnergyBar: true, level: popLv });
      }
    } else {
      const c = state.creature;
      const magR = magnetRadius();
      if (magR > 0) {
        ctx.save(); ctx.strokeStyle = 'rgba(79, 244, 255, 0.14)'; ctx.setLineDash([4, 6]);
        ctx.beginPath(); ctx.arc(c.x, c.y, magR, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      if (state.showRays && c.rays.length) {
        for (const ray of c.rays) {
          const ex = c.x + ray.dx * ray.hitDist, ey = c.y + ray.dy * ray.hitDist;
          ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(ex, ey);
          if (ray.hitType === 'food') { ctx.strokeStyle = 'rgba(79, 244, 255, 0.42)'; ctx.lineWidth = 1.4; }
          else if (ray.hitType === 'danger') { ctx.strokeStyle = 'rgba(255, 77, 109, 0.48)'; ctx.lineWidth = 1.4; }
          else { ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)'; ctx.lineWidth = 1; }
          ctx.stroke();
          if (ray.hitType !== 'none') { ctx.fillStyle = ray.hitType === 'food' ? '#4ff4ff' : '#ff4d6d'; ctx.beginPath(); ctx.arc(ex, ey, 2.8, 0, Math.PI * 2); ctx.fill(); }
        }
      }
      const info = getEvoInfo(state.evoLevel);
      CreatureRenderer.draw(ctx, c, info.majorIdx, info.color, {
        level: state.evoLevel,
        showEnergyBar: stage.mode === 'survival',
        shieldActive: stage.mode === 'roguelike' && state.rogue.shield > 0,
      });

      // Fog modifier radial vignette around creature
      if (hasMod('fog')) {
        ctx.save();
        const fogR = rayLen() * 1.15;
        const g = ctx.createRadialGradient(c.x, c.y, fogR * 0.45, c.x, c.y, fogR * 1.45);
        g.addColorStop(0, 'rgba(6, 10, 18, 0)');
        g.addColorStop(1, 'rgba(6, 10, 18, 0.78)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
        ctx.restore();
      }

      // Live AI Thought Bubble (Spectacle!)
      if (state.thought && state.speed <= 8) {
        ctx.save();
        ctx.font = '700 11px "Noto Sans KR", sans-serif';
        const tw = ctx.measureText(state.thought).width + 16;
        const bx = clamp(c.x - tw / 2, 8, WORLD_W - tw - 8);
        const by = clamp(c.y - 46, 46, WORLD_H - 30);
        ctx.fillStyle = 'rgba(8, 15, 28, 0.82)';
        ctx.strokeStyle = state.thoughtColor;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, tw, 22, 11);
        else ctx.rect(bx, by, tw, 22);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = state.thoughtColor;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(state.thought, bx + tw / 2, by + 11.5);
        ctx.restore();
      }
    }

    for (const p of state.particles) { ctx.save(); ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); ctx.restore(); }
    ctx.font = '700 13px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
    for (const fl of state.floaters) { ctx.save(); ctx.globalAlpha = Math.max(0, fl.life); ctx.fillStyle = fl.color; ctx.fillText(fl.text, fl.x, fl.y); ctx.restore(); }
  }

  // ---------- Bulletproof Cross-Version Save / Load / Backup ----------
  function exportData() {
    return {
      v: 11, brain: agent.serialize(),
      petName: state.petName, personality: state.personality,
      instincts: state.instincts,
      achievements: state.achievements, missions: state.missions,
      np: state.np, skills: state.skills,
      totalEats: state.totalEats, totalHits: state.totalHits,
      totalPraises: state.totalPraises, totalScolds: state.totalScolds,
      evoLevel: state.evoLevel, evoTier: state.evoTier,
      clearedStages: state.clearedStages,
      bestFloor: state.rogue.bestFloor, towerBestFloor: state.tower.bestFloor,
      bestSurvival: state.surv.bestTime, bestWave: state.surv.bestWave, bestScore: state.surv.bestScore,
      history: state.history,
    };
  }
  function importData(data) {
    if (!data || typeof data !== 'object') return { ok: false, weightsLoaded: false };
    const weightsLoaded = !!(data.brain && agent.deserialize(data.brain));
    state.petName = data.petName || 'NEURO-01';
    state.personality = data.personality || 'balanced';
    state.instincts = Object.assign({ wallMargin: 1.0, droneCaution: 1.0, foodDrive: 1.0, poisonFear: 1.0, reflections: 0 }, data.instincts || {});
    state.achievements = data.achievements || {};
    state.missions = Array.isArray(data.missions) ? data.missions : [];
    ensureMissions();
    state.np = data.np || 0;
    state.skills = Object.assign({ agility: 0, vision: 0, dash: 0, magnet: 0, metabolism: 0 }, data.skills || {});
    state.totalEats = data.totalEats || 0; state.totalHits = data.totalHits || 0;
    state.totalPraises = data.totalPraises || 0; state.totalScolds = data.totalScolds || 0;
    const computedLv = levelForEats(state.totalEats);
    state.evoLevel = Math.max(computedLv, data.evoLevel || 1);
    state.evoTier = getEvoInfo(state.evoLevel).majorIdx;
    state.clearedStages = data.clearedStages || {};
    state.rogue.bestFloor = data.bestFloor || 0;
    state.tower.bestFloor = data.towerBestFloor || 0;
    state.surv.bestTime = data.bestSurvival || 0; state.surv.bestWave = data.bestWave || 1; state.surv.bestScore = data.bestScore || 0;
    state.history = Array.isArray(data.history) ? data.history.slice(-50) : [];
    saveBrain();
    emit('skills'); emit('raising'); emit('stats'); emit('history');
    return { ok: true, weightsLoaded };
  }
  function saveBrain() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(exportData())); } catch (e) {} }
  function loadBrain() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return importData(JSON.parse(raw)).ok;
      for (const k of LEGACY_SAVE_KEYS) {
        const legacyRaw = localStorage.getItem(k);
        if (legacyRaw) return importData(JSON.parse(legacyRaw)).ok;
      }
    } catch (e) {}
    return false;
  }
  function resetBrain() {
    agent.reset(); state.np = 0; state.skills = { agility: 0, vision: 0, dash: 0, magnet: 0, metabolism: 0 };
    state.personality = 'balanced'; state.instincts = { wallMargin: 1.0, droneCaution: 1.0, foodDrive: 1.0, poisonFear: 1.0, reflections: 0 };
    state.achievements = {}; state.missions = []; ensureMissions();
    state.totalEats = 0; state.totalHits = 0; state.totalPraises = 0; state.totalScolds = 0;
    state.evoLevel = 1; state.evoTier = 0; state.rogue.bestFloor = 0; state.tower.bestFloor = 0;
    state.surv.bestTime = 0; state.surv.bestWave = 1; state.surv.bestScore = 0;
    state.history = []; state.windowReward = 0; state.windowEats = 0; state.windowHits = 0; state.windowTicks = 0;
    saveBrain(); loadStage(state.stageId); emit('skills'); emit('raising'); emit('history'); emit('stats');
  }

  setInterval(() => { if (agent.trainSteps > 0 || state.np > 0) saveBrain(); }, 12000);
  loadBrain();
  ensureMissions();
  loadStage('sandbox');

  return {
    WORLD_W, WORLD_H, agent, state,
    on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    getStage, loadStage, stepPhysics, renderArena,
    praise, scold, dropGoldenSnack, handleArenaClick,
    buySkill, allowedActions, evoProgress,
    getPersonality, setPersonality, setPetName, computeIQ,
    pickRelic, startRoguelikeRun,
    startTowerRun, getTowerTier, isPureTower, STAGE_MODIFIERS,
    setAutoCoach, speak, selfReflect,
    adoptChampionBrain, nextEvoGeneration,
    exportCourseCode, importCourseCode,
    saveBrain, loadBrain, resetBrain, exportData, importData,
  };
})();
