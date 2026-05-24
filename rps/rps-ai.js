/**
 * 高级石头剪刀布AI - 浏览器版本
 * 使用多种策略组合，包括：
 * 1. 马尔可夫链预测
 * 2. 模式识别
 * 3. 频率分析
 * 4. Iocaine Powder风格的元策略
 * 
 * 参考：http://overview.cc/RockPaperScissors
 */

class RPSAI {
  constructor() {
    this.history = []; // 对手历史
    this.myHistory = []; // 我的历史
    this.wins = 0;
    this.losses = 0;
    this.ties = 0;

    // 马尔可夫链转移矩阵
    this.markov = {
      R: { R: 0, P: 0, S: 0 },
      P: { R: 0, P: 0, S: 0 },
      S: { R: 0, P: 0, S: 0 }
    };

    // 频率统计
    this.frequency = { R: 0, P: 0, S: 0 };

    // 模式库（记录长度为2-5的模式）
    this.patterns = {};

    // 策略权重
    this.strategyWeights = {
      markov: 0.3,
      frequency: 0.2,
      pattern: 0.3,
      antiPattern: 0.2
    };

    // 策略历史表现
    this.strategyPerformance = {
      markov: [],
      frequency: [],
      pattern: [],
      antiPattern: []
    };
  }

  // 获取AI的出拳
  getMove() {
    if (this.history.length < 2) {
      // 前几轮随机出拳
      return this.randomMove();
    }

    // 使用多种策略预测
    const predictions = {
      markov: this.markovPredict(),
      frequency: this.frequencyPredict(),
      pattern: this.patternPredict(),
      antiPattern: this.antiPatternPredict()
    };

    // 加权投票
    const votes = { R: 0, P: 0, S: 0 };
    for (const strategy in predictions) {
      const prediction = predictions[strategy];
      const weight = this.getAdaptiveWeight(strategy);
      votes[prediction] += weight;
    }

    // 选择得票最高的预测，然后出克制它的招
    const predictedMove = this.getMaxVote(votes);
    return this.counterMove(predictedMove);
  }

  // 马尔可夫链预测
  markovPredict() {
    if (this.history.length < 2) return this.randomMove();

    const lastMove = this.history[this.history.length - 1];
    const transitions = this.markov[lastMove];

    // 选择转移概率最高的
    let maxProb = -1;
    let prediction = 'R';
    for (const move in transitions) {
      const prob = transitions[move];
      if (prob > maxProb) {
        maxProb = prob;
        prediction = move;
      }
    }

    return prediction;
  }

  // 频率预测
  frequencyPredict() {
    const total = this.frequency.R + this.frequency.P + this.frequency.S;
    if (total === 0) return this.randomMove();

    // 选择出现频率最高的
    let maxFreq = -1;
    let prediction = 'R';
    for (const move in this.frequency) {
      const freq = this.frequency[move];
      if (freq > maxFreq) {
        maxFreq = freq;
        prediction = move;
      }
    }

    return prediction;
  }

  // 模式识别预测
  patternPredict() {
    if (this.history.length < 3) return this.randomMove();

    // 查找最近2-4个动作的模式
    for (let len = 4; len >= 2; len--) {
      const recentPattern = this.history.slice(-len).join('');
      if (this.patterns[recentPattern]) {
        // 找到模式，预测下一个
        const patternStats = this.patterns[recentPattern];
        let maxCount = -1;
        let prediction = 'R';
        for (const move in patternStats) {
          const count = patternStats[move];
          if (count > maxCount) {
            maxCount = count;
            prediction = move;
          }
        }
        return prediction;
      }
    }

    return this.randomMove();
  }

  // 反模式预测（预测对手会预测我们）
  antiPatternPredict() {
    // 基于我们的历史预测对手会出什么
    if (this.myHistory.length < 2) return this.randomMove();

    const lastMyMove = this.myHistory[this.myHistory.length - 1];
    // 对手可能会出克制我们的招
    const counterToMe = this.counterMove(lastMyMove);
    // 所以我们出克制对手的招
    return this.counterMove(counterToMe);
  }

  // 自适应权重
  getAdaptiveWeight(strategy) {
    const performance = this.strategyPerformance[strategy];
    if (performance.length < 5) {
      return this.strategyWeights[strategy];
    }

    // 计算最近5轮的胜率
    const recent = performance.slice(-5);
    const wins = recent.filter(r => r === 'win').length;
    const winRate = wins / recent.length;

    // 根据胜率调整权重
    return this.strategyWeights[strategy] * (0.5 + winRate);
  }

  // 更新模型
  update(opponentMove, myMove) {
    // 记录历史
    this.history.push(opponentMove);
    this.myHistory.push(myMove);

    // 更新马尔可夫链
    if (this.history.length >= 2) {
      const prevMove = this.history[this.history.length - 2];
      this.markov[prevMove][opponentMove]++;
    }

    // 更新频率
    this.frequency[opponentMove]++;

    // 更新模式库
    for (let len = 2; len <= 4; len++) {
      if (this.history.length >= len + 1) {
        const pattern = this.history.slice(-len - 1, -1).join('');
        if (!this.patterns[pattern]) {
          this.patterns[pattern] = { R: 0, P: 0, S: 0 };
        }
        this.patterns[pattern][opponentMove]++;
      }
    }

    // 更新统计
    const result = this.getResult(myMove, opponentMove);
    if (result === 'win') this.wins++;
    else if (result === 'lose') this.losses++;
    else this.ties++;
  }

  // 辅助函数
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

  getMaxVote(votes) {
    let maxVote = -1;
    let prediction = 'R';
    for (const move in votes) {
      const vote = votes[move];
      if (vote > maxVote) {
        maxVote = vote;
        prediction = move;
      }
    }
    return prediction;
  }

  getStats() {
    const total = this.wins + this.losses + this.ties;
    return {
      wins: this.wins,
      losses: this.losses,
      ties: this.ties,
      winRate: total > 0 ? (this.wins / total * 100).toFixed(1) : 0
    };
  }
}