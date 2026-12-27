// ============================================================
//  NEURO-PET v9 OMEGA-BRAIN: 412,119-Param Rainbow-Lite Dueling DQN
//  - 10.27x expanded over v8: [44, 512, 464, 320, 7(V+6A)]
//  - Dueling Architecture: Q(s,a) = V(s) + A(s,a) - mean(A)
//  - Prioritized Experience Replay (PER) + 3-Step Return
//  - Micro-batched Adam updates (zero frame spikes at 60fps / 16x)
//  - Int16 Base64 binary weight compression (~1.05MB for 412K params)
//  - Pure-Eval Greedy Mode for 100F Challenge Tower
// ============================================================

function packF32ToB64(arr) {
  const bytes = new Uint8Array(arr.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < arr.length; i++) {
    const v = Math.max(-7.999, Math.min(7.999, arr[i]));
    view.setInt16(i * 2, Math.round(v * 4096), true);
  }
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
}

function unpackB64ToF32(b64, dst) {
  let bytes;
  if (typeof atob === 'function') {
    const bin = atob(b64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } else {
    bytes = new Uint8Array(Buffer.from(b64, 'base64'));
  }
  if (bytes.length !== dst.length * 2) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < dst.length; i++) dst[i] = view.getInt16(i * 2, true) / 4096;
  return true;
}

class MLP {
  constructor(sizes, dueling = false) {
    this.sizes = sizes.slice();
    this.dueling = !!dueling;
    this.numActions = this.dueling ? (sizes[sizes.length - 1] - 1) : sizes[sizes.length - 1];
    this.layers = [];
    for (let l = 0; l < sizes.length - 1; l++) {
      const inN = sizes[l], outN = sizes[l + 1];
      const scale = Math.sqrt(2 / inN);
      const w = new Float32Array(outN * inN);
      const b = new Float32Array(outN);
      for (let i = 0; i < w.length; i++) w[i] = (Math.random() * 2 - 1) * scale;
      this.layers.push({
        inN, outN, w, b,
        mw: new Float32Array(w.length), vw: new Float32Array(w.length),
        mb: new Float32Array(outN), vb: new Float32Array(outN),
        gw: new Float32Array(w.length), gb: new Float32Array(outN),
        outBuf: new Float32Array(outN),
        deltaBuf: new Float32Array(outN),
      });
    }
    this.stepCount = 0;
    this.qOut = new Float32Array(this.numActions);
    this.lastActs = sizes.map((n, idx) =>
      new Float32Array(idx === sizes.length - 1 ? this.numActions : n)
    );
  }

  forward(input, record = false) {
    let prev = input;
    if (record) {
      const dst0 = this.lastActs[0];
      const len = Math.min(dst0.length, input.length);
      for (let i = 0; i < len; i++) dst0[i] = input[i];
    }
    const numL = this.layers.length;
    for (let l = 0; l < numL; l++) {
      const L = this.layers[l];
      const { inN, outN, w, b, outBuf } = L;
      const isLast = l === numL - 1;
      for (let o = 0; o < outN; o++) {
        let sum = b[o];
        const row = o * inN;
        for (let i = 0; i < inN; i++) sum += w[row + i] * prev[i];
        outBuf[o] = isLast ? sum : (sum > 0 ? sum : 0.01 * sum);
      }
      if (record && !isLast) this.lastActs[l + 1].set(outBuf);
      prev = outBuf;
    }

    if (this.dueling) {
      const v = prev[0];
      const K = this.numActions;
      let meanA = 0;
      for (let a = 0; a < K; a++) meanA += prev[1 + a];
      meanA /= K;
      for (let a = 0; a < K; a++) this.qOut[a] = v + prev[1 + a] - meanA;
    } else {
      this.qOut.set(prev);
    }

    if (record) this.lastActs[numL].set(this.qOut);
    return this.qOut;
  }

  predict(input, record = false) {
    return this.forward(input, record);
  }

  zeroGrad() {
    for (const L of this.layers) { L.gw.fill(0); L.gb.fill(0); }
  }

  accumulateGrad(input, action, tdError, sampleWeight = 1.0) {
    this.forward(input, false);
    const numL = this.layers.length;
    const clipped = Math.max(-1.5, Math.min(1.5, tdError));
    const dLoss = -clipped * sampleWeight;

    const lastL = this.layers[numL - 1];
    lastL.deltaBuf.fill(0);
    if (this.dueling) {
      const K = this.numActions;
      const invK = 1 / K;
      lastL.deltaBuf[0] = dLoss;
      for (let k = 0; k < K; k++) {
        lastL.deltaBuf[1 + k] = (k === action ? (1 - invK) : -invK) * dLoss;
      }
    } else {
      lastL.deltaBuf[action] = dLoss;
    }

    for (let l = numL - 1; l >= 0; l--) {
      const L = this.layers[l];
      const prevAct = l === 0 ? input : this.layers[l - 1].outBuf;
      const prevDelta = l > 0 ? this.layers[l - 1].deltaBuf : null;
      if (prevDelta) prevDelta.fill(0);

      const { inN, outN, w, gw, gb, deltaBuf } = L;
      for (let o = 0; o < outN; o++) {
        const d = deltaBuf[o];
        if (d === 0) continue;
        gb[o] += d;
        const row = o * inN;
        for (let i = 0; i < inN; i++) {
          gw[row + i] += d * prevAct[i];
          if (prevDelta) prevDelta[i] += w[row + i] * d;
        }
      }
      if (prevDelta) {
        for (let i = 0; i < inN; i++) {
          if (prevAct[i] <= 0) prevDelta[i] *= 0.01;
        }
      }
    }
  }

  stepAdam(batchSize, lr = 0.0011, beta1 = 0.9, beta2 = 0.999, eps = 1e-8) {
    this.stepCount++;
    const invB = 1 / batchSize;
    const bc1 = 1 - Math.pow(beta1, this.stepCount);
    const bc2 = 1 - Math.pow(beta2, this.stepCount);
    const stepLr = lr * Math.sqrt(bc2) / bc1;
    for (const L of this.layers) {
      const { w, b, gw, gb, mw, vw, mb, vb } = L;
      for (let i = 0; i < w.length; i++) {
        const g = Math.max(-2, Math.min(2, gw[i] * invB));
        mw[i] = beta1 * mw[i] + (1 - beta1) * g;
        vw[i] = beta2 * vw[i] + (1 - beta2) * g * g;
        w[i] -= stepLr * mw[i] / (Math.sqrt(vw[i]) + eps);
      }
      for (let i = 0; i < b.length; i++) {
        const g = Math.max(-2, Math.min(2, gb[i] * invB));
        mb[i] = beta1 * mb[i] + (1 - beta1) * g;
        vb[i] = beta2 * vb[i] + (1 - beta2) * g * g;
        b[i] -= stepLr * mb[i] / (Math.sqrt(vb[i]) + eps);
      }
    }
  }

  copyFrom(other, tau = 1.0) {
    for (let l = 0; l < this.layers.length; l++) {
      const dst = this.layers[l], src = other.layers[l];
      if (tau >= 1.0) {
        dst.w.set(src.w); dst.b.set(src.b);
      } else {
        const inv = 1 - tau;
        for (let i = 0; i < dst.w.length; i++) dst.w[i] = inv * dst.w[i] + tau * src.w[i];
        for (let i = 0; i < dst.b.length; i++) dst.b[i] = inv * dst.b[i] + tau * src.b[i];
      }
    }
  }

  cloneMutated(rate = 0.08, sigma = 0.12) {
    const m = new MLP(this.sizes, this.dueling);
    m.copyFrom(this, 1.0);
    for (const L of m.layers) {
      for (let i = 0; i < L.w.length; i++) {
        if (Math.random() < rate) {
          const n = ((Math.random() + Math.random() + Math.random()) / 1.5 - 1) * sigma;
          L.w[i] += n;
        }
      }
      for (let i = 0; i < L.b.length; i++) {
        if (Math.random() < rate) {
          L.b[i] += ((Math.random() + Math.random() + Math.random()) / 1.5 - 1) * sigma * 0.5;
        }
      }
    }
    return m;
  }

  serialize() {
    return {
      fmt: 'i16b64',
      sizes: this.sizes,
      dueling: this.dueling,
      stepCount: this.stepCount,
      layers: this.layers.map(L => ({
        w: packF32ToB64(L.w),
        b: packF32ToB64(L.b),
      })),
    };
  }

  deserialize(data) {
    if (!data || !data.layers || data.layers.length !== this.layers.length) return false;
    if (!!data.dueling !== this.dueling) return false;
    this.stepCount = data.stepCount || 0;
    const isB64 = data.fmt === 'i16b64';
    for (let l = 0; l < this.layers.length; l++) {
      const src = data.layers[l];
      const dst = this.layers[l];
      if (isB64) {
        if (typeof src.w !== 'string' || typeof src.b !== 'string') return false;
        if (!unpackB64ToF32(src.w, dst.w) || !unpackB64ToF32(src.b, dst.b)) return false;
      } else {
        if (!Array.isArray(src.w) || src.w.length !== dst.w.length) return false;
        dst.w.set(src.w);
        dst.b.set(src.b);
      }
      dst.mw.fill(0); dst.vw.fill(0);
      dst.mb.fill(0); dst.vb.fill(0);
    }
    return true;
  }
}

class DQNAgent {
  constructor(inputSize = 44, numActions = 6) {
    this.inputSize = inputSize;
    this.numActions = numActions;
    // OMEGA 10.27x Brain: [44, 512, 464, 320, 7(V+6A)] = 412,119 parameters!
    this.sizes = [inputSize, 512, 464, 320, numActions + 1];
    this.dueling = true;
    this.nStep = 3;
    this.reset();
  }

  get paramCount() {
    let total = 0;
    for (const L of this.net.layers) total += L.w.length + L.b.length;
    return total;
  }

  reset() {
    this.net = new MLP(this.sizes, this.dueling);
    this.target = new MLP(this.sizes, this.dueling);
    this.target.copyFrom(this.net, 1.0);

    this.bufferCap = 24000;
    this.buffer = [];
    this.bufPtr = 0;
    this.maxPrio = 1.5;
    this.nBuf = [];

    this.gamma = 0.95;
    this.lr = 0.0011;
    this.batchSize = 8;
    this.microBatch = 2; // 2 PER samples per call -> zero frame spikes!
    this.accumCount = 0;
    this.accumLoss = 0;

    this.epsilon = 0.78;
    this.epsilonMin = 0.03;
    this.epsilonDecay = 0.9992;
    this.manualEpsilon = null;

    this.totalSteps = 0;
    this.trainSteps = 0;
    this.lastLoss = 0;
    this.lastQ = new Float32Array(this.numActions);
    this.lastAction = 0;
    this.wasExplore = false;
  }

  get currentEpsilon() {
    return this.manualEpsilon !== null ? this.manualEpsilon : this.epsilon;
  }

  /**
   * Choose an action among [0 .. allowedActions-1].
   * Pass greedyOnly=true in Challenge Tower for pure trained AI verification!
   */
  act(state, allowedActions = this.numActions, greedyOnly = false) {
    const q = this.net.predict(state, true);
    this.lastQ.set(q);
    const limit = Math.max(1, Math.min(allowedActions, this.numActions));
    let action = 0;

    if (!greedyOnly && Math.random() < this.currentEpsilon) {
      this.wasExplore = true;
      if (limit >= 2 && this.trainSteps > 30 && Math.random() < 0.45) {
        let best1 = 0, best2 = 1;
        if (q[best2] > q[best1]) { best1 = 1; best2 = 0; }
        for (let i = 2; i < limit; i++) {
          if (q[i] > q[best1]) { best2 = best1; best1 = i; }
          else if (q[i] > q[best2]) { best2 = i; }
        }
        action = best2;
      } else {
        action = Math.floor(Math.random() * limit);
      }
    } else {
      let best = -Infinity;
      for (let i = 0; i < limit; i++) {
        if (q[i] > best) { best = q[i]; action = i; }
      }
      this.wasExplore = false;
    }
    this.lastAction = action;
    return action;
  }

  _pushReplay(exp) {
    if (this.buffer.length < this.bufferCap) {
      this.buffer.push(exp);
    } else {
      this.buffer[this.bufPtr] = exp;
    }
    this.bufPtr = (this.bufPtr + 1) % this.bufferCap;
  }

  remember(s, a, r, s2, done = false) {
    this.nBuf.push({
      s: Float32Array.from(s),
      a,
      r,
      s2: Float32Array.from(s2),
      done: !!done,
    });

    while (this.nBuf.length >= this.nStep || (done && this.nBuf.length > 0)) {
      let R = 0;
      let g = 1.0;
      let endDone = false;
      let endS2 = this.nBuf[0].s2;
      const stepsUsed = Math.min(this.nStep, this.nBuf.length);
      for (let k = 0; k < stepsUsed; k++) {
        R += g * this.nBuf[k].r;
        g *= this.gamma;
        endS2 = this.nBuf[k].s2;
        if (this.nBuf[k].done) { endDone = true; break; }
      }
      const first = this.nBuf.shift();
      this._pushReplay({
        s: first.s,
        a: first.a,
        r: R,
        s2: endS2,
        done: endDone,
        gammaN: g,
        prio: this.maxPrio,
      });
      if (!done) break;
    }

    this.totalSteps++;
    if (this.manualEpsilon === null && this.epsilon > this.epsilonMin) {
      this.epsilon = Math.max(this.epsilonMin, this.epsilon * this.epsilonDecay);
    }
  }

  injectHumanReward(amount, lookback = 16) {
    const n = this.buffer.length;
    if (n === 0) return;
    const count = Math.min(lookback, n);
    let weight = 1.0;
    for (let k = 0; k < count; k++) {
      const idx = (this.bufPtr - 1 - k + n) % n;
      this.buffer[idx].r += amount * weight;
      this.buffer[idx].prio = Math.max(this.buffer[idx].prio, this.maxPrio * 1.5);
      weight *= 0.84;
    }
    for (let u = 0; u < 4; u++) this.train(true);
  }

  _samplePERIndex(n) {
    let bestIdx = Math.floor(Math.random() * n);
    let bestP = this.buffer[bestIdx].prio;
    for (let t = 0; t < 3; t++) {
      const cand = Math.floor(Math.random() * n);
      const cp = this.buffer[cand].prio;
      if (cp > bestP) { bestP = cp; bestIdx = cand; }
    }
    return bestIdx;
  }

  /**
   * Micro-batched PER + Dueling Double DQN training.
   * Accumulates `microBatch` samples per call and steps Adam every `batchSize`
   * so 412K-param brain runs without frame drops even at 16x speed!
   */
  train(focusRecent = false, allowedActions = this.numActions) {
    const n = this.buffer.length;
    if (n < this.batchSize) return 0;
    const limit = Math.max(1, Math.min(allowedActions, this.numActions));

    if (this.accumCount === 0) {
      this.net.zeroGrad();
      this.accumLoss = 0;
    }

    const count = focusRecent ? 4 : this.microBatch;
    for (let b = 0; b < count; b++) {
      let idx;
      if (focusRecent && b < 3) {
        idx = (this.bufPtr - 1 - (b % Math.min(16, n)) + n) % n;
      } else if (this.accumCount === 0 && b === 0) {
        idx = Math.floor(Math.random() * n);
      } else {
        idx = this._samplePERIndex(n);
      }
      const e = this.buffer[idx];
      const qCurr = this.net.predict(e.s, false)[e.a];

      let targetQ = e.r;
      if (!e.done) {
        const qNextOnline = this.net.predict(e.s2, false);
        let bestA = 0, bestV = -Infinity;
        for (let i = 0; i < limit; i++) {
          if (qNextOnline[i] > bestV) { bestV = qNextOnline[i]; bestA = i; }
        }
        const qNextTarget = this.target.predict(e.s2, false)[bestA];
        targetQ += (e.gammaN || this.gamma) * Math.max(-45, Math.min(45, qNextTarget));
      }

      const td = targetQ - qCurr;
      const absTd = Math.abs(td);
      this.accumLoss += absTd;

      const newPrio = Math.pow(absTd + 0.05, 0.65);
      e.prio = newPrio;
      if (newPrio > this.maxPrio) this.maxPrio = Math.min(8.0, newPrio);

      this.net.accumulateGrad(e.s, e.a, td, 1.0);
      this.accumCount++;
    }

    if (this.accumCount >= this.batchSize) {
      this.net.stepAdam(this.accumCount, this.lr);
      this.target.copyFrom(this.net, 0.025);
      this.trainSteps++;
      this.lastLoss = this.accumLoss / this.accumCount;
      this.accumCount = 0;
    }
    return this.lastLoss;
  }

  loadMLP(mlp) {
    this.net.copyFrom(mlp, 1.0);
    this.target.copyFrom(mlp, 1.0);
    this.epsilon = Math.min(this.epsilon, 0.12);
    this.accumCount = 0;
  }

  serialize() {
    return {
      v: 4,
      net: this.net.serialize(),
      epsilon: this.epsilon,
      totalSteps: this.totalSteps,
      trainSteps: this.trainSteps,
    };
  }

  deserialize(data) {
    if (!data || !data.net) return false;
    if (!this.net.deserialize(data.net)) return false;
    this.target.copyFrom(this.net, 1.0);
    this.epsilon = typeof data.epsilon === 'number' ? data.epsilon : 0.12;
    this.totalSteps = data.totalSteps || 0;
    this.trainSteps = data.trainSteps || 0;
    this.buffer = [];
    this.bufPtr = 0;
    this.nBuf = [];
    this.accumCount = 0;
    return true;
  }
}

if (typeof module !== 'undefined') module.exports = { MLP, DQNAgent };
