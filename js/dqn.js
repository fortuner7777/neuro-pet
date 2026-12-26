// ============================================================
//  Real Online Double DQN (Deep Q-Network) with Adam Optimizer
//  + Experience Replay + Soft Target Network + Human Reward Credit
//  + Neuroevolution Clone/Mutate for Evolution Lab
// ============================================================

class MLP {
  constructor(sizes) {
    this.sizes = sizes.slice();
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
      });
    }
    this.stepCount = 0;
    this.lastActs = sizes.map(n => new Float32Array(n));
  }

  forward(input, record = false) {
    let prev = input;
    if (record) {
      for (let i = 0; i < input.length; i++) this.lastActs[0][i] = input[i];
    }
    const acts = [prev];
    for (let l = 0; l < this.layers.length; l++) {
      const { inN, outN, w, b } = this.layers[l];
      const isLast = l === this.layers.length - 1;
      const out = new Float32Array(outN);
      for (let o = 0; o < outN; o++) {
        let sum = b[o];
        const row = o * inN;
        for (let i = 0; i < inN; i++) sum += w[row + i] * prev[i];
        out[o] = isLast ? sum : (sum > 0 ? sum : 0.01 * sum);
      }
      if (record) this.lastActs[l + 1].set(out);
      acts.push(out);
      prev = out;
    }
    return acts;
  }

  predict(input, record = false) {
    const acts = this.forward(input, record);
    return acts[acts.length - 1];
  }

  zeroGrad() {
    for (const L of this.layers) { L.gw.fill(0); L.gb.fill(0); }
  }

  accumulateGrad(input, action, tdError) {
    const acts = this.forward(input, false);
    const numL = this.layers.length;
    const dLoss = -Math.max(-1, Math.min(1, tdError));
    let delta = new Float32Array(this.layers[numL - 1].outN);
    delta[action] = dLoss;

    for (let l = numL - 1; l >= 0; l--) {
      const L = this.layers[l];
      const prevAct = acts[l];
      const nextDelta = l > 0 ? new Float32Array(L.inN) : null;
      for (let o = 0; o < L.outN; o++) {
        const d = delta[o];
        if (d === 0) continue;
        L.gb[o] += d;
        const row = o * L.inN;
        for (let i = 0; i < L.inN; i++) {
          L.gw[row + i] += d * prevAct[i];
          if (nextDelta) nextDelta[i] += L.w[row + i] * d;
        }
      }
      if (nextDelta) {
        for (let i = 0; i < L.inN; i++) {
          if (prevAct[i] <= 0) nextDelta[i] *= 0.01;
        }
        delta = nextDelta;
      }
    }
  }

  stepAdam(batchSize, lr = 0.0025, beta1 = 0.9, beta2 = 0.999, eps = 1e-8) {
    this.stepCount++;
    const invB = 1 / batchSize;
    const bc1 = 1 - Math.pow(beta1, this.stepCount);
    const bc2 = 1 - Math.pow(beta2, this.stepCount);
    for (const L of this.layers) {
      for (let i = 0; i < L.w.length; i++) {
        const g = Math.max(-2, Math.min(2, L.gw[i] * invB));
        L.mw[i] = beta1 * L.mw[i] + (1 - beta1) * g;
        L.vw[i] = beta2 * L.vw[i] + (1 - beta2) * g * g;
        L.w[i] -= lr * (L.mw[i] / bc1) / (Math.sqrt(L.vw[i] / bc2) + eps);
      }
      for (let i = 0; i < L.b.length; i++) {
        const g = Math.max(-2, Math.min(2, L.gb[i] * invB));
        L.mb[i] = beta1 * L.mb[i] + (1 - beta1) * g;
        L.vb[i] = beta2 * L.vb[i] + (1 - beta2) * g * g;
        L.b[i] -= lr * (L.mb[i] / bc1) / (Math.sqrt(L.vb[i] / bc2) + eps);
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
  cloneMutated(rate = 0.14, sigma = 0.18) {
    const m = new MLP(this.sizes);
    m.copyFrom(this, 1.0);
    for (const L of m.layers) {
      for (let i = 0; i < L.w.length; i++) {
        if (Math.random() < rate) {
          // Box-Muller approx using sum of 3 uniforms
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
      stepCount: this.stepCount,
      layers: this.layers.map(L => ({ w: r4(L.w), b: r4(L.b) })),
    };
  }

  deserialize(data) {
    if (!data || !data.layers || data.layers.length !== this.layers.length) return false;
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
  constructor(inputSize = 40, numActions = 6) {
    this.inputSize = inputSize;
    this.numActions = numActions;
    // 10.5x expanded Deep Q-Network: 39,414 parameters (vs 3,734 in v6)
    this.sizes = [inputSize, 160, 144, 64, numActions];
    this.reset();
  }

  get paramCount() {
    let total = 0;
    for (const L of this.net.layers) total += L.w.length + L.b.length;
    return total;
  }

  reset() {
    this.net = new MLP(this.sizes);
    this.target = new MLP(this.sizes);
    this.target.copyFrom(this.net, 1.0);

    this.bufferCap = 18000;
    this.buffer = [];
    this.bufPtr = 0;

    this.gamma = 0.94;
    this.lr = 0.0014;
    this.batchSize = 16;
    this.epsilon = 0.85;
    this.epsilonMin = 0.04;
    this.epsilonDecay = 0.99935;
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
   * Allows locking action 5 (Dash) until unlocked by skill upgrades.
   */
  act(state, allowedActions = this.numActions) {
    const q = this.net.predict(state, true);
    this.lastQ.set(q);
    const limit = Math.max(1, Math.min(allowedActions, this.numActions));
    let action = 0;
    if (Math.random() < this.currentEpsilon) {
      action = Math.floor(Math.random() * limit);
      this.wasExplore = true;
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

  remember(s, a, r, s2, done = false) {
    const exp = {
      s: Float32Array.from(s),
      a,
      r,
      s2: Float32Array.from(s2),
      done: !!done,
    };
    if (this.buffer.length < this.bufferCap) {
      this.buffer.push(exp);
    } else {
      this.buffer[this.bufPtr] = exp;
    }
    this.bufPtr = (this.bufPtr + 1) % this.bufferCap;
    this.totalSteps++;
    if (this.manualEpsilon === null && this.epsilon > this.epsilonMin) {
      this.epsilon = Math.max(this.epsilonMin, this.epsilon * this.epsilonDecay);
    }
  }

  injectHumanReward(amount, lookback = 14) {
    const n = this.buffer.length;
    if (n === 0) return;
    const count = Math.min(lookback, n);
    let weight = 1.0;
    for (let k = 0; k < count; k++) {
      const idx = (this.bufPtr - 1 - k + n) % n;
      this.buffer[idx].r += amount * weight;
      weight *= 0.82;
    }
    for (let u = 0; u < 4; u++) this.train(true);
  }

  train(focusRecent = false, allowedActions = this.numActions) {
    const n = this.buffer.length;
    if (n < this.batchSize) return 0;
    const limit = Math.max(1, Math.min(allowedActions, this.numActions));

    this.net.zeroGrad();
    let lossSum = 0;

    for (let b = 0; b < this.batchSize; b++) {
      let idx;
      if (focusRecent && b < 12) {
        idx = (this.bufPtr - 1 - (b % Math.min(16, n)) + n) % n;
      } else {
        idx = Math.floor(Math.random() * n);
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
        targetQ += this.gamma * Math.max(-35, Math.min(35, qNextTarget));
      }

      const td = targetQ - qCurr;
      lossSum += Math.abs(td);
      this.net.accumulateGrad(e.s, e.a, td);
    }

    this.net.stepAdam(this.batchSize, this.lr);
    this.target.copyFrom(this.net, 0.02);
    this.trainSteps++;
    this.lastLoss = lossSum / this.batchSize;
    return this.lastLoss;
  }

  loadMLP(mlp) {
    this.net.copyFrom(mlp, 1.0);
    this.target.copyFrom(mlp, 1.0);
    this.epsilon = Math.min(this.epsilon, 0.15);
  }

  serialize() {
    return {
      v: 2,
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
    this.epsilon = typeof data.epsilon === 'number' ? data.epsilon : 0.15;
    this.totalSteps = data.totalSteps || 0;
    this.trainSteps = data.trainSteps || 0;
    this.buffer = [];
    this.bufPtr = 0;
    return true;
  }
}

if (typeof module !== 'undefined') module.exports = { MLP, DQNAgent };
