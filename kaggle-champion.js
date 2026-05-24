/**
 * Kaggle RPS Champion Algorithm
 * 
 * Based on 1st place solution by thisisbowen
 * Core: Multi-Armed Bandit + Dirichlet Distribution + Multi-Strategy Ensemble
 * 
 * Key innovations:
 * 1. Multiple prediction agents from rpscontest.com
 * 2. 1-step and 2-steps ahead transformed agents
 * 3. Dirichlet distribution for strategy selection
 * 4. Adaptive decay and reward system
 */

class KaggleChampion {
  constructor() {
    this.history = [];
    this.myHistory = [];
    this.wins = 0;
    this.losses = 0;
    this.ties = 0;

    // 策略池（模拟 rpscontest agents）
    this.agents = {
      // 基础策略
      frequency: new FrequencyAgent(),
      markov1: new MarkovAgent(1),
      markov2: new MarkovAgent(2),
      pattern: new PatternAgent(),
      antiPattern: new AntiPatternAgent(),
      
      // 高级策略
      cycle: new CycleAgent(),
      antiCycle: new AntiCycleAgent(),
      random: new RandomAgent(),
      
      // 元策略
      meta1: new MetaAgent(1),
      meta2: new MetaAgent(2)
    };

    // Multi-Armed Bandit 参数
    this.mab = {
      alpha: {}, // Dirichlet 参数
      decay: 0.9, // 衰减率
      epsilon: 0.1, // 探索率
      
      // 初始化 Dirichlet 参数
      init: () => {
        for (const name in this.agents) {
          this.mab.alpha[name] = 1.0; // 初始为1（均匀分布）
        }
      }
    };
    this.mab.init();

    // 策略性能追踪
    this.performance = {};
    for (const name in this.agents) {
      this.performance[name] = {
        wins: 0,
        losses: 0,
        total: 0,
        lastResults: [] // 最近100轮结果
      };
    }

    // 当前选择的策略
    this.currentAgent = 'frequency';
    
    // Dirichlet 采样缓存
    this.dirichletCache = {};
  }

  getMove() {
    if (this.history.length < 3) {
      // 第一招默认出布
      if (this.history.length === 0) {
        return 'P';
      }
      return this.randomMove();
    }

    // 1. 从 Dirichlet 分布中采样策略权重
    const weights = this.sampleDirichlet();
    
    // 2. 根据权重选择策略
    this.currentAgent = this.selectAgent(weights);
    
    // 3. 获取该策略的预测
    const prediction = this.agents[this.currentAgent].predict(this.history, this.myHistory);
    
    // 4. 应用元策略变换
    const finalMove = this.applyMetaTransform(prediction);
    
    return finalMove;
  }

  /**
   * 从 Dirichlet 分布中采样
   * Dirichlet 分布确保所有权重和为1，且偏向表现好的策略
   */
  sampleDirichlet() {
    const weights = {};
    let sum = 0;
    
    for (const name in this.mab.alpha) {
      // Gamma 分布采样（Dirichlet 的边际分布）
      const alpha = this.mab.alpha[name];
      weights[name] = this.gammaSample(alpha, 1);
      sum += weights[name];
    }
    
    // 归一化
    for (const name in weights) {
      weights[name] /= sum;
    }
    
    return weights;
  }

  /**
   * Gamma 分布采样（简化版）
   */
  gammaSample(alpha, beta) {
    // Marsaglia and Tsang's method
    if (alpha < 1) {
      return this.gammaSample(alpha + 1, beta) * Math.pow(Math.random(), 1 / alpha);
    }
    
    const d = alpha - 1/3;
    const c = 1 / Math.sqrt(9 * d);
    
    while (true) {
      let x, v;
      do {
        x = this.gaussianSample();
        v = 1 + c * x;
      } while (v <= 0);
      
      v = v * v * v;
      const u = Math.random();
      
      if (u < 1 - 0.331 * (x * x) * (x * x)) {
        return d * v / beta;
      }
      
      if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) {
        return d * v / beta;
      }
    }
  }

  /**
   * 高斯分布采样（Box-Muller 变换）
   */
  gaussianSample() {
    let u1, u2;
    do {
      u1 = Math.random();
      u2 = Math.random();
    } while (u1 <= Number.EPSILON);
    
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  /**
   * 根据权重选择策略（轮盘赌选择）
   */
  selectAgent(weights) {
    // ε-贪婪策略：小概率随机探索
    if (Math.random() < this.mab.epsilon) {
      const names = Object.keys(this.agents);
      return names[Math.floor(Math.random() * names.length)];
    }
    
    // 轮盘赌选择
    const r = Math.random();
    let cumulative = 0;
    
    for (const name in weights) {
      cumulative += weights[name];
      if (r <= cumulative) {
        return name;
      }
    }
    
    return Object.keys(this.agents)[0];
  }

  /**
   * 应用元策略变换（1-step ahead / 2-steps ahead）
   */
  applyMetaTransform(prediction) {
    const r = Math.random();
    
    if (r < 0.4) {
      // 40% 直接使用预测
      return prediction;
    } else if (r < 0.7) {
      // 30% 1-step ahead: 预测对手会出克制预测的招，所以我们出克制那个招的招
      return this.counterMove(this.counterMove(prediction));
    } else {
      // 30% 2-steps ahead: 再多一层
      return this.counterMove(this.counterMove(this.counterMove(prediction)));
    }
  }

  update(opponentMove, myMove) {
    // 更新历史
    this.history.push(opponentMove);
    this.myHistory.push(myMove);

    // 更新所有策略
    for (const name in this.agents) {
      this.agents[name].update(opponentMove, myMove);
    }

    // 更新当前策略的性能
    const result = this.getResult(myMove, opponentMove);
    const perf = this.performance[this.currentAgent];
    
    if (result === 'win') {
      perf.wins++;
      // 更新 Dirichlet 参数（增加该策略的权重）
      this.mab.alpha[this.currentAgent] += 1.0;
    } else if (result === 'lose') {
      perf.losses++;
      // 减少该策略的权重
      this.mab.alpha[this.currentAgent] = Math.max(0.1, this.mab.alpha[this.currentAgent] - 0.5);
    }
    perf.total++;
    perf.lastResults.push(result);
    
    // 只保留最近100轮
    if (perf.lastResults.length > 100) {
      const removed = perf.lastResults.shift();
      if (removed === 'win') perf.wins--;
      else if (removed === 'lose') perf.losses--;
      perf.total--;
    }

    // 衰减所有策略的权重（防止过拟合）
    for (const name in this.mab.alpha) {
      this.mab.alpha[name] *= this.mab.decay;
      this.mab.alpha[name] = Math.max(0.1, this.mab.alpha[name]); // 最小值
    }

    // 更新统计（从用户角度）
    const userResult = this.getResult(opponentMove, myMove);
    if (userResult === 'win') {
      this.wins++;  // 用户赢了
    } else if (userResult === 'lose') {
      this.losses++;  // 用户输了
    } else {
      this.ties++;  // 平局
    }
  }

  randomMove() {
    const moves = ['R', 'P', 'S'];
    return moves[Math.floor(Math.random() * 3)];
  }

  counterMove(move) {
    const counters = { R: 'P', P: 'S', S: 'R' };
    return counters[move];
  }

  getResult(myMove, opponentMove) {
    if (myMove === opponentMove) return 'tie';
    if (
      (myMove === 'R' && opponentMove === 'S') ||
      (myMove === 'P' && opponentMove === 'R') ||
      (myMove === 'S' && opponentMove === 'P')
    ) {
      return 'win';
    }
    return 'lose';
  }

  getStats() {
    const total = this.wins + this.losses + this.ties;
    const nonTieTotal = this.wins + this.losses;
    
    return {
      wins: this.wins,
      losses: this.losses,
      ties: this.ties,
      winRate: nonTieTotal > 0 ? (this.wins / nonTieTotal * 100).toFixed(1) : 0,
      totalGames: total,
      currentAgent: this.currentAgent,
      topAgents: this.getTopAgents()
    };
  }

  getTopAgents() {
    const agents = [];
    for (const name in this.performance) {
      const perf = this.performance[name];
      if (perf.total > 0) {
        agents.push({
          name,
          winRate: (perf.wins / perf.total * 100).toFixed(1),
          total: perf.total
        });
      }
    }
    return agents.sort((a, b) => parseFloat(b.winRate) - parseFloat(a.winRate)).slice(0, 3);
  }
}

// ========== 策略实现 ==========

/**
 * 频率分析策略
 */
class FrequencyAgent {
  constructor() {
    this.frequency = { R: 0, P: 0, S: 0 };
  }

  predict(history) {
    const total = this.frequency.R + this.frequency.P + this.frequency.S;
    if (total === 0) return 'R';
    
    let maxFreq = -1;
    let prediction = 'R';
    for (const move in this.frequency) {
      if (this.frequency[move] > maxFreq) {
        maxFreq = this.frequency[move];
        prediction = move;
      }
    }
    
    // 出克制最频繁招式的招
    const counters = { R: 'P', P: 'S', S: 'R' };
    return counters[prediction];
  }

  update(opponentMove) {
    this.frequency[opponentMove]++;
  }
}

/**
 * 马尔可夫链策略
 */
class MarkovAgent {
  constructor(order) {
    this.order = order;
    this.transitions = {};
  }

  predict(history) {
    if (history.length < this.order) return 'R';
    
    const key = history.slice(-this.order).join('');
    if (!this.transitions[key]) return 'R';
    
    const counts = this.transitions[key];
    let maxCount = -1;
    let prediction = 'R';
    
    for (const move in counts) {
      if (counts[move] > maxCount) {
        maxCount = counts[move];
        prediction = move;
      }
    }
    
    const counters = { R: 'P', P: 'S', S: 'R' };
    return counters[prediction];
  }

  update(opponentMove, myMove, history) {
    if (history && history.length >= this.order) {
      const key = history.slice(-this.order).join('');
      if (!this.transitions[key]) {
        this.transitions[key] = { R: 0, P: 0, S: 0 };
      }
      this.transitions[key][opponentMove]++;
    }
  }
}

/**
 * 模式匹配策略
 */
class PatternAgent {
  constructor() {
    this.patterns = {};
  }

  predict(history) {
    if (history.length < 5) return 'R';
    
    // 查找最近3-5个动作的模式
    for (let len = 5; len >= 3; len--) {
      const pattern = history.slice(-len).join('');
      if (this.patterns[pattern]) {
        const counts = this.patterns[pattern];
        let maxCount = -1;
        let prediction = 'R';
        
        for (const move in counts) {
          if (counts[move] > maxCount) {
            maxCount = counts[move];
            prediction = move;
          }
        }
        
        const counters = { R: 'P', P: 'S', S: 'R' };
        return counters[prediction];
      }
    }
    
    return 'R';
  }

  update(opponentMove, myMove, history) {
    if (history && history.length >= 3) {
      for (let len = 3; len <= 5; len++) {
        if (history.length >= len) {
          const pattern = history.slice(-len).join('');
          if (!this.patterns[pattern]) {
            this.patterns[pattern] = { R: 0, P: 0, S: 0 };
          }
          this.patterns[pattern][opponentMove]++;
        }
      }
    }
  }
}

/**
 * 反模式策略
 */
class AntiPatternAgent {
  constructor() {
    this.patternAgent = new PatternAgent();
  }

  predict(history) {
    const prediction = this.patternAgent.predict(history);
    // 反向操作
    const antiCounters = { R: 'S', P: 'R', S: 'P' };
    return antiCounters[prediction];
  }

  update(opponentMove, myMove, history) {
    this.patternAgent.update(opponentMove, myMove, history);
  }
}

/**
 * 循环策略
 */
class CycleAgent {
  constructor() {
    this.cycle = ['R', 'P', 'S'];
    this.index = 0;
  }

  predict(history) {
    const move = this.cycle[this.index];
    this.index = (this.index + 1) % 3;
    return move;
  }

  update() {}
}

/**
 * 反循环策略
 */
class AntiCycleAgent {
  constructor() {
    this.lastOpponentMove = 'R';
  }

  predict(history) {
    if (history.length === 0) return 'R';
    
    // 预测对手会循环
    const last = history[history.length - 1];
    const cycle = { R: 'P', P: 'S', S: 'R' };
    const predicted = cycle[last];
    
    const counters = { R: 'P', P: 'S', S: 'R' };
    return counters[predicted];
  }

  update(opponentMove) {
    this.lastOpponentMove = opponentMove;
  }
}

/**
 * 随机策略
 */
class RandomAgent {
  predict() {
    const moves = ['R', 'P', 'S'];
    return moves[Math.floor(Math.random() * 3)];
  }

  update() {}
}

/**
 * 元策略（多层预测）
 */
class MetaAgent {
  constructor(level) {
    this.level = level;
    this.baseAgent = new FrequencyAgent();
  }

  predict(history) {
    let prediction = this.baseAgent.predict(history);
    
    // 应用多层变换
    const counters = { R: 'P', P: 'S', S: 'R' };
    for (let i = 0; i < this.level; i++) {
      prediction = counters[prediction];
    }
    
    return prediction;
  }

  update(opponentMove, myMove, history) {
    this.baseAgent.update(opponentMove);
  }
}
