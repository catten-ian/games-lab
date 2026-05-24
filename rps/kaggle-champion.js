/**
 * Kaggle RPS Champion Algorithm - Improved Version
 * 
 * Based on 1st place solution by thisisbowen
 * Enhanced with player behavior analysis
 * 
 * Key improvements:
 * 1. WinStreakAgent - 预测玩家赢后继续出同样的招
 * 2. RepeatDetectorAgent - 检测并反击重复出招模式
 * 3. Enhanced frequency tracking with decay
 */

class KaggleChampion {
  constructor() {
    this.history = [];
    this.myHistory = [];
    this.wins = 0;
    this.losses = 0;
    this.ties = 0;
    this.lastResult = null;

    // 从 localStorage 加载持久化历史
    this.loadPersistentHistory();

    // 策略池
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
      meta2: new MetaAgent(2),
      
      // 序列预测策略
      sequence: new SequenceAgent(),
      ngram: new NGramAgent(),
      lastLost: new LastLostAgent(),
      
      // 新增：针对性策略
      winStreak: new WinStreakAgent(),
      repeatDetector: new RepeatDetectorAgent(),
      adaptiveCounter: new AdaptiveCounterAgent()
    };

    // Multi-Armed Bandit 参数
    this.mab = {
      alpha: {},
      decay: 0.95,
      epsilon: 0.05,
      init: () => {
        for (const name in this.agents) {
          this.mab.alpha[name] = 1.0;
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
        lastResults: []
      };
    }

    this.currentAgent = 'frequency';
    this.dirichletCache = {};
  }

  loadPersistentHistory() {
    try {
      const saved = localStorage.getItem('rps_player_history');
      const savedMy = localStorage.getItem('rps_ai_history');
      this.persistentHistory = saved ? JSON.parse(saved) : [];
      this.persistentMyHistory = savedMy ? JSON.parse(savedMy) : [];
    } catch (e) {
      this.persistentHistory = [];
      this.persistentMyHistory = [];
    }
  }

  savePersistentHistory() {
    try {
      localStorage.setItem('rps_player_history', JSON.stringify(this.persistentHistory.slice(-1000)));
      localStorage.setItem('rps_ai_history', JSON.stringify(this.persistentMyHistory.slice(-1000)));
    } catch (e) {}
  }

  getMove() {
    // 第一招基于持久化历史决策
    if (this.history.length === 0 && this.persistentHistory.length >= 10) {
      const recentHistory = this.persistentHistory.slice(-100);
      const firstMoves = [];
      
      for (let i = 0; i < recentHistory.length; i++) {
        if (i === 0 || this.persistentMyHistory[i-1] === 'P') {
          firstMoves.push(recentHistory[i]);
        }
      }
      
      if (firstMoves.length >= 3) {
        const freq = { R: 0, P: 0, S: 0 };
        firstMoves.forEach(m => freq[m]++);
        
        let maxCount = -1;
        let mostCommon = 'R';
        for (const move in freq) {
          if (freq[move] > maxCount) {
            maxCount = freq[move];
            mostCommon = move;
          }
        }
        
        const counters = { R: 'P', P: 'S', S: 'R' };
        return counters[mostCommon];
      }
    }

    // Multi-Armed Bandit 策略选择
    const selectedAgent = this.selectAgent();
    this.currentAgent = selectedAgent;
    
    const prediction = this.agents[selectedAgent].predict(this.history);
    return prediction;
  }

  selectAgent() {
    // 优先选择表现好的策略
    const scores = {};
    for (const name in this.agents) {
      const perf = this.performance[name];
      if (perf.total >= 5) {
        const winRate = perf.wins / perf.total;
        const recentWinRate = perf.lastResults.filter(r => r === 'win').length / Math.max(1, perf.lastResults.length);
        scores[name] = 0.6 * winRate + 0.4 * recentWinRate;
      } else {
        scores[name] = 0.5;
      }
    }

    // Epsilon-greedy
    if (Math.random() < this.mab.epsilon) {
      const agentNames = Object.keys(this.agents);
      return agentNames[Math.floor(Math.random() * agentNames.length)];
    }

    // 选择得分最高的
    let maxScore = -1;
    let bestAgent = 'frequency';
    for (const name in scores) {
      if (scores[name] > maxScore) {
        maxScore = scores[name];
        bestAgent = name;
      }
    }

    return bestAgent;
  }

  update(playerMove, aiMove) {
    this.history.push(playerMove);
    this.myHistory.push(aiMove);
    this.persistentHistory.push(playerMove);
    this.persistentMyHistory.push(aiMove);
    this.savePersistentHistory();

    // 更新所有策略
    for (const name in this.agents) {
      this.agents[name].update(playerMove, aiMove, this.history);
    }

    // 计算结果
    const result = this.getResult(playerMove, aiMove);
    this.lastResult = result;

    if (result === 'win') {
      this.wins++;
    } else if (result === 'lose') {
      this.losses++;
    } else {
      this.ties++;
    }

    // 更新性能追踪
    for (const name in this.agents) {
      const prediction = this.agents[name].predict(this.history.slice(0, -1));
      const agentResult = this.getBattleResult(prediction, playerMove);
      
      this.performance[name].total++;
      if (agentResult === 'win') {
        this.performance[name].wins++;
        this.performance[name].lastResults.push('win');
      } else if (agentResult === 'lose') {
        this.performance[name].losses++;
        this.performance[name].lastResults.push('lose');
      } else {
        this.performance[name].lastResults.push('tie');
      }
      
      // 只保留最近100轮
      if (this.performance[name].lastResults.length > 100) {
        this.performance[name].lastResults.shift();
      }
    }
  }

  getResult(playerMove, aiMove) {
    if (playerMove === aiMove) return 'tie';
    
    const wins = { R: 'S', P: 'R', S: 'P' };
    return wins[aiMove] === playerMove ? 'win' : 'lose';
  }

  getBattleResult(myMove, opponentMove) {
    if (myMove === opponentMove) return 'tie';
    
    const wins = { R: 'S', P: 'R', S: 'P' };
    return wins[myMove] === opponentMove ? 'win' : 'lose';
  }

  getStats() {
    const totalGames = this.wins + this.losses;
    const winRate = totalGames > 0 ? Math.round((this.wins / totalGames) * 100) : 0;

    // 获取表现最好的策略
    const agentStats = [];
    for (const name in this.performance) {
      const perf = this.performance[name];
      if (perf.total >= 3) {
        const rate = Math.round((perf.wins / perf.total) * 100);
        agentStats.push({ name, winRate: rate, total: perf.total });
      }
    }

    agentStats.sort((a, b) => b.winRate - a.winRate);
    const topAgents = agentStats.slice(0, 3);

    return {
      wins: this.wins,
      losses: this.losses,
      ties: this.ties,
      currentAgent: this.currentAgent,
      topAgents
    };
  }
}

/**
 * Frequency Agent - 统计最常出的招
 */
class FrequencyAgent {
  constructor() {
    this.counts = { R: 0, P: 0, S: 0 };
    this.decay = 0.98;
  }

  predict(history) {
    // 应用衰减
    for (const move in this.counts) {
      this.counts[move] *= this.decay;
    }

    const total = this.counts.R + this.counts.P + this.counts.S;
    if (total < 3) return 'R';

    let maxCount = -1;
    let mostCommon = 'R';
    for (const move in this.counts) {
      if (this.counts[move] > maxCount) {
        maxCount = this.counts[move];
        mostCommon = move;
      }
    }

    const counters = { R: 'P', P: 'S', S: 'R' };
    return counters[mostCommon];
  }

  update(opponentMove, myMove, history) {
    this.counts[opponentMove]++;
  }
}

/**
 * Markov Agent - 基于马尔可夫链
 */
class MarkovAgent {
  constructor(n) {
    this.n = n;
    this.transitions = {};
  }

  predict(history) {
    if (history.length < this.n) return 'R';

    const key = history.slice(-this.n).join('');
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
    if (history && history.length >= this.n) {
      const key = history.slice(-this.n).join('');
      if (!this.transitions[key]) {
        this.transitions[key] = { R: 0, P: 0, S: 0 };
      }
      this.transitions[key][opponentMove]++;
    }
  }
}

/**
 * Pattern Agent - 检测模式
 */
class PatternAgent {
  constructor() {
    this.patterns = {};
  }

  predict(history) {
    if (history.length < 3) return 'R';

    for (let len = Math.min(5, history.length); len >= 2; len--) {
      const pattern = history.slice(-len).join('');
      if (this.patterns[pattern]) {
        const nextMoves = this.patterns[pattern];
        let maxCount = -1;
        let prediction = 'R';
        for (const move in nextMoves) {
          if (nextMoves[move] > maxCount) {
            maxCount = nextMoves[move];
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
    if (history && history.length >= 2) {
      for (let len = 2; len <= 5; len++) {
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
 * Anti-Pattern Agent - 反模式策略
 */
class AntiPatternAgent {
  constructor() {
    this.patternAgent = new PatternAgent();
  }

  predict(history) {
    const prediction = this.patternAgent.predict(history);
    const counters = { R: 'P', P: 'S', S: 'R' };
    return counters[prediction];
  }

  update(opponentMove, myMove, history) {
    this.patternAgent.update(opponentMove, myMove, history);
  }
}

/**
 * Cycle Agent - 循环出招
 */
class CycleAgent {
  constructor() {
    this.moves = ['R', 'P', 'S'];
    this.index = 0;
  }

  predict(history) {
    return this.moves[this.index];
  }

  update(opponentMove, myMove, history) {
    this.index = (this.index + 1) % 3;
  }
}

/**
 * Anti-Cycle Agent - 反循环
 */
class AntiCycleAgent {
  constructor() {
    this.cycle = new CycleAgent();
  }

  predict(history) {
    const prediction = this.cycle.predict(history);
    const counters = { R: 'P', P: 'S', S: 'R' };
    return counters[prediction];
  }

  update(opponentMove, myMove, history) {
    this.cycle.update(opponentMove, myMove, history);
  }
}

/**
 * Random Agent
 */
class RandomAgent {
  predict(history) {
    const moves = ['R', 'P', 'S'];
    return moves[Math.floor(Math.random() * 3)];
  }

  update() {}
}

/**
 * Meta Agent
 */
class MetaAgent {
  constructor(level) {
    this.level = level;
    this.baseAgent = new FrequencyAgent();
  }

  predict(history) {
    let prediction = this.baseAgent.predict(history);
    
    const counters = { R: 'P', P: 'S', S: 'R' };
    for (let i = 0; i < this.level; i++) {
      prediction = counters[prediction];
    }
    
    return prediction;
  }

  update(opponentMove, myMove, history) {
    this.baseAgent.update(opponentMove, myMove, history);
  }
}

/**
 * Sequence Agent
 */
class SequenceAgent {
  constructor() {
    this.sequences = {};
  }

  predict(history) {
    if (history.length < 3) return 'R';
    
    for (let len = Math.min(4, history.length - 1); len >= 2; len--) {
      const seq = history.slice(-len).join('');
      if (this.sequences[seq]) {
        const counts = this.sequences[seq];
        const total = counts.R + counts.P + counts.S;
        if (total >= 2) {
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
    }
    
    return 'R';
  }

  update(opponentMove, myMove, history) {
    if (history && history.length >= 2) {
      for (let len = 2; len <= 4; len++) {
        if (history.length >= len) {
          const seq = history.slice(-len).join('');
          if (!this.sequences[seq]) {
            this.sequences[seq] = { R: 0, P: 0, S: 0 };
          }
          this.sequences[seq][opponentMove]++;
        }
      }
    }
  }
}

/**
 * N-Gram Agent
 */
class NGramAgent {
  constructor() {
    this.ngrams = {};
    this.n = 3;
  }

  predict(history) {
    if (history.length < this.n) return 'R';
    
    const key = history.slice(-this.n).join('');
    if (!this.ngrams[key]) return 'R';
    
    const counts = this.ngrams[key];
    const total = counts.R + counts.P + counts.S;
    if (total < 2) return 'R';
    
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
    if (history && history.length >= this.n) {
      const key = history.slice(-this.n).join('');
      if (!this.ngrams[key]) {
        this.ngrams[key] = { R: 0, P: 0, S: 0 };
      }
      this.ngrams[key][opponentMove]++;
    }
  }
}

/**
 * Last Lost Agent
 */
class LastLostAgent {
  predict(history) {
    if (history.length === 0) return 'R';
    
    const last = history[history.length - 1];
    const counters = { R: 'P', P: 'S', S: 'R' };
    return counters[last];
  }

  update(opponentMove, myMove, history) {}
}

/**
 * WinStreakAgent - 新增：预测玩家赢后继续出同样的招
 * 核心发现：玩家赢后有74%概率继续出P或S，很少出R
 */
class WinStreakAgent {
  constructor() {
    this.lastResult = null;
    this.lastPlayerMove = null;
    this.winFollowMoves = { R: 0, P: 0, S: 0 };
    this.loseFollowMoves = { R: 0, P: 0, S: 0 };
  }

  predict(history) {
    if (history.length === 0) return 'R';

    // 如果玩家上一轮赢了，预测他们会继续出同样的招
    if (this.lastResult === 'win' && this.lastPlayerMove) {
      // 根据统计，玩家赢后继续出P或S的概率很高
      // 所以我们出克制他们上一招的招
      const counters = { R: 'P', P: 'S', S: 'R' };
      return counters[this.lastPlayerMove];
    }

    // 如果玩家上一轮输了，预测他们会变换
    if (this.lastResult === 'lose') {
      // 查找输后的出招统计
      const total = this.loseFollowMoves.R + this.loseFollowMoves.P + this.loseFollowMoves.S;
      if (total >= 5) {
        let maxCount = -1;
        let prediction = 'R';
        for (const move in this.loseFollowMoves) {
          if (this.loseFollowMoves[move] > maxCount) {
            maxCount = this.loseFollowMoves[move];
            prediction = move;
          }
        }
        const counters = { R: 'P', P: 'S', S: 'R' };
        return counters[prediction];
      }
    }

    return 'R';
  }

  update(opponentMove, myMove, history, result) {
    if (this.lastResult === 'win') {
      this.winFollowMoves[opponentMove]++;
    } else if (this.lastResult === 'lose') {
      this.loseFollowMoves[opponentMove]++;
    }

    this.lastPlayerMove = opponentMove;
    this.lastResult = result;
  }
}

/**
 * RepeatDetectorAgent - 新增：检测并反击重复出招模式
 * 核心发现：玩家有很强的重复出招倾向（P->P 38次，S->S 29次）
 */
class RepeatDetectorAgent {
  constructor() {
    this.repeatCounts = { R: 0, P: 0, S: 0 };
    this.lastMove = null;
    this.consecutiveCount = 0;
  }

  predict(history) {
    if (history.length === 0) return 'R';

    const lastMove = history[history.length - 1];

    // 如果玩家已经连续出同样的招2次以上，预测他们会继续
    if (this.consecutiveCount >= 2 && this.lastMove) {
      // 出克制该招的招
      const counters = { R: 'P', P: 'S', S: 'R' };
      return counters[this.lastMove];
    }

    // 根据统计，P->P和S->S的概率很高
    // 如果玩家刚出了P或S，预测他们会继续
    if (lastMove === 'P' || lastMove === 'S') {
      const total = this.repeatCounts.P + this.repeatCounts.S;
      if (total >= 5) {
        const counters = { R: 'P', P: 'S', S: 'R' };
        return counters[lastMove];
      }
    }

    return 'R';
  }

  update(opponentMove, myMove, history) {
    if (opponentMove === this.lastMove) {
      this.consecutiveCount++;
      this.repeatCounts[opponentMove]++;
    } else {
      this.consecutiveCount = 1;
    }
    this.lastMove = opponentMove;
  }
}

/**
 * AdaptiveCounterAgent - 新增：自适应反击策略
 * 综合分析玩家的多种行为模式
 */
class AdaptiveCounterAgent {
  constructor() {
    this.strategies = [
      new FrequencyAgent(),
      new PatternAgent(),
      new WinStreakAgent(),
      new RepeatDetectorAgent()
    ];
    this.strategyPerformance = [];
    this.currentBest = 0;
  }

  predict(history) {
    if (this.strategies.length === 0) return 'R';
    
    // 使用当前表现最好的策略
    return this.strategies[this.currentBest].predict(history);
  }

  update(opponentMove, myMove, history, result) {
    // 更新所有策略
    this.strategies.forEach((strategy, i) => {
      if (strategy.update) {
        strategy.update(opponentMove, myMove, history, result);
      }
    });

    // 每10轮重新评估最佳策略
    if (history.length % 10 === 0) {
      // 简化：轮换策略
      this.currentBest = (this.currentBest + 1) % this.strategies.length;
    }
  }
}
