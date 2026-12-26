// ============================================================
//  NEURO-PET v8 HYPER-BRAIN: Rainbow-Lite Double Dueling DQN
//  - Dueling Architecture: Q(s,a) = V(s) + A(s,a) - mean(A)
//  - Prioritized Experience Replay (PER) with TD-error priority
//  - 3-Step Return (N-Step TD) for faster multi-step credit
//  - Zero-GC pre-allocated Float32Array buffers (fast at 16x!)
//  - Guided Exploration + Soft Target Network + Human Reward
//  - Neuroevolution Clone/Mutate for Evolution Lab
// ============================================================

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
    // lastActs stores activations for UI visualizer (final column = Q values)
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
    // Forward pass fills each layer's outBuf in place
    this.forward(input, false);
    const numL = this.layers.length;
    // Huber-clipped TD gradient
    const clipped = Math.max(-1.5, Math.min(1.5, tdError));
    const dLoss = -clipped * sampleWeight;

    const lastL = this.layers[numL - 1];
    lastL.deltaBuf.fill(0);
    if (this.dueling) {
      // Q(s,a) = V(s) + A(s,a) - (1/K) * sum_k A(s,k)
      const K = this.numActions;
      const invK = 1 / K;
      lastL.deltaBuf[0] = dLoss; // dL/dV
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

  stepAdam(batchSize, lr = 0.0018, beta1 = 0.9, beta2 = 0.999, eps = 1e-8) {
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

  /** Create a mutated clone for the Evolution Lab. */
  cloneMutated(rate = 0.12, sigma = 0.16) {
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
    const r4 = arr => {
      const out = new Array(arr.length);
      for (let i = 0; i < arr.length; i++) out[i] = Math.round(arr[i] * 10000) / 10000;
      return out;
    };
    return {
      sizes: this.sizes,
      dueling: this.dueling,
      stepCount: this.stepCount,
      layers: this.layers.map(L => ({ w: r4(L.w), b: r4(L.b) })),
    };
  }

  deserialize(data) {
    if (!data || !data.layers || data.layers.length !== this.layers.length) return false;
    if (!!data.dueling !== this.dueling) return false;
    this.stepCount = data.stepCount || 0;
    for (let l = 0; l < this.layers.length; l++) {
      if (data.layers[l].w.length !== this.layers[l].w.length) return false;
      this.layers[l].w.set(data.layers[l].w);
      this.layers[l].b.set(data.layers[l].b);
      this.layers[l].mw.fill(0); this.layers[l].vw.fill(0);
      this.layers[l].mb.fill(0); this.layers[l].vb.fill(0);
    }
    return true;
  }
}

class DQNAgent {
  constructor(inputSize = 44, numActions = 6) {
    this.inputSize = inputSize;
    this.numActions = numActions;
    // Dueling 10x Deep Q-Network: [44, 160, 144, 64, 7] (V + 6 Advantages) = 40,121 params
    this.sizes = [inputSize, 160, 144, 64, numActions + 1];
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

    this.bufferCap = 20000;
    this.buffer = [];
    this.bufPtr = 0;
    this.maxPrio = 1.5;
    this.nBuf = []; // 3-step return queue

    this.gamma = 0.95;
    this.lr = 0.0018;
    this.batchSize = 16;
    this.epsilon = 0.80;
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
   * Uses Guided Exploration (top-2 Q mix) so exploration discovers smart moves
   * instead of blindly slamming into walls.
   */
  act(state, allowedActions = this.numActions) {
    const q = this.net.predict(state, true);
    this.lastQ.set(q);
    const limit = Math.max(1, Math.min(allowedActions, this.numActions));
    let action = 0;

    if (Math.random() < this.currentEpsilon) {
      this.wasExplore = true;
      if (limit >= 2 && this.trainSteps > 40 && Math.random() < 0.45) {
        // Guided exploration: pick 2nd-best action to test smart alternatives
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

    // Flush 3-step transition when queue reaches nStep (or immediately on episode end)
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
      this.buffer[idx].prio = Math.max(this.buffer[idx].prio, this.maxPrio * 1.4);
      weight *= 0.84;
    }
    for (let u = 0; u < 4; u++) this.train(true);
  }

  /** Fast O(k) Prioritized Experience Replay draw (tournament PER). */
  _samplePERIndex(n) {
    let bestIdx = Math.floor(Math.random() * n);
    let bestP = this.buffer[bestIdx].prio;
    // 4-way priority tournament: focuses replay on high-TD critical transitions
    for (let t = 0; t < 3; t++) {
      const cand = Math.floor(Math.random() * n);
      const cp = this.buffer[cand].prio;
      if (cp > bestP) { bestP = cp; bestIdx = cand; }
    }
    return bestIdx;
  }

  train(focusRecent = false, allowedActions = this.numActions) {
    const n = this.buffer.length;
    if (n < this.batchSize) return 0;
    const limit = Math.max(1, Math.min(allowedActions, this.numActions));

    this.net.zeroGrad();
    let lossSum = 0;

    for (let b = 0; b < this.batchSize; b++) {
      let idx;
      if (focusRecent && b < 10) {
        idx = (this.bufPtr - 1 - (b % Math.min(16, n)) + n) % n;
      } else if (b < 2) {
        // Always include 2 uniform samples for stability (prevents PER overfitting)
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
      lossSum += absTd;

      // Update PER priority for this transition
      const newPrio = Math.pow(absTd + 0.05, 0.65);
      e.prio = newPrio;
      if (newPrio > this.maxPrio) this.maxPrio = Math.min(8.0, newPrio);

      this.net.accumulateGrad(e.s, e.a, td, 1.0);
    }

    this.net.stepAdam(this.batchSize, this.lr);
    this.target.copyFrom(this.net, 0.025);
    this.trainSteps++;
    this.lastLoss = lossSum / this.batchSize;
    return this.lastLoss;
  }

  loadMLP(mlp) {
    this.net.copyFrom(mlp, 1.0);
    this.target.copyFrom(mlp, 1.0);
    this.epsilon = Math.min(this.epsilon, 0.12);
  }

  serialize() {
    return {
      v: 3,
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
    return true;
  }
}

if (typeof module !== 'undefined') module.exports = { MLP, DQNAgent };
