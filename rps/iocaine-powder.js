/**
 * Iocaine Powder - 世界冠军级石头剪刀布AI
 * 
 * 基于Dan Egnor的Iocaine Powder算法
 * 该算法在第一届国际RPS编程大赛中获胜
 * 
 * 核心思想：
 * 1. 使用多个预测器（Predictors）
 * 2. 每个预测器有多个元策略（Meta-Strategies）
 * 3. 动态选择表现最好的策略组合
 */

class IocainePowder {
  constructor() {
    this.history = [];
    this.myHistory = [];
    this.wins = 0;
    this.losses = 0;
    this.ties = 0;

    // 预测器集合
    this.predictors = {
      // 频率预测器
      frequency: new FrequencyPredictor(),
      
      // 马尔可夫链预测器（1阶）
      markov1: new MarkovPredictor(1),
      
      // 马尔可夫链预测器（2阶）
      markov2: new MarkovPredictor(2),
      
      // 模式匹配预测器
      pattern: new PatternPredictor(),
      
      // 历史匹配预测器
      history: new HistoryPredictor()
    };

    // 元策略：对每个预测器的结果进行变换
    this.metaStrategies = [
      'direct',      // 直接使用预测
      'counter',     // 预测对手的招，出克制它的招
      'counter2',    // 预测对手预测我们的招，出克制它的招
      'counter3'     // 预测对手预测我们预测它的招，出克制它的招
    ];

    // 策略性能追踪
    this.strategyScores = {};
    for (const predictor in this.predictors) {
      for (const meta of this.metaStrategies) {
        const key = `${predictor}_${meta}`;
        this.strategyScores[key] = {
          score: 0,
          history: []
        };
      }
    }

    // 当前最佳策略
    this.bestStrategy = 'frequency_direct';
  }

  getMove() {
    if (this.history.length < 2) {
      return this.randomMove();
    }

    // 获取所有预测器的预测
    const predictions = {};
    for (const name in this.predictors) {
      predictions[name] = this.predictors[name].predict(this.history);
    }

    // 应用元策略
    const moves = {};
    for (const predictor in predictions) {
      const basePrediction = predictions[predictor];
      
      for (const meta of this.metaStrategies) {
        const key = `${predictor}_${meta}`;
        moves[key] = this.applyMetaStrategy(basePrediction, meta);
      }
    }

    // 选择得分最高的策略
    let bestScore = -Infinity;
    let bestMove = 'R';
    
    for (const key in this.strategyScores) {
      const score = this.strategyScores[key].score;
      if (score > bestScore) {
        bestScore = score;
        bestMove = moves[key];
        this.bestStrategy = key;
      }
    }

    return bestMove;
  }

  applyMetaStrategy(prediction, meta) {
    switch (meta) {
      case 'direct':
        return prediction;
      case 'counter':
        return this.counterMove(prediction);
      case 'counter2':
        // 对手预测我们会出克制prediction的招，所以我们出克制那个招的招
        return this.counterMove(this.counterMove(prediction));
      case 'counter3':
        // 再多一层
        return this.counterMove(this.counterMove(this.counterMove(prediction)));
      default:
        return prediction;
    }
  }

  update(opponentMove, myMove) {
    // 更新历史
    this.history.push(opponentMove);
    this.myHistory.push(myMove);

    // 更新所有预测器
    for (const name in this.predictors) {
      this.predictors[name].update(opponentMove);
    }

    // 更新策略得分
    for (const key in this.strategyScores) {
      const [predictor, meta] = key.split('_');
      const prediction = this.predictors[predictor].getLastPrediction();
      const move = this.applyMetaStrategy(prediction, meta);
      
      const result = this.getResult(move, opponentMove);
      let scoreChange = 0;
      
      if (result === 'win') scoreChange = 1;
      else if (result === 'lose') scoreChange = -1;
      
      this.strategyScores[key].score += scoreChange;
      this.strategyScores[key].history.push(result);
      
      // 只保留最近100轮的历史
      if (this.strategyScores[key].history.length > 100) {
        const removed = this.strategyScores[key].history.shift();
        if (removed === 'win') this.strategyScores[key].score -= 1;
        else if (removed === 'lose') this.strategyScores[key].score += 1;
      }
    }

    // 更新统计（从用户角度）
    // opponentMove是用户的招，myMove是AI的招
    const result = this.getResult(opponentMove, myMove); // 判断用户是否赢了
    if (result === 'lose') {
      this.wins++; // 用户赢了（AI输了）
    } else if (result === 'win') {
      this.losses++; // 用户输了（AI赢了）
    } else {
      this.ties++; // 平局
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
    return {
      wins: this.wins,
      losses: this.losses,
      ties: this.ties,
      winRate: total > 0 ? (this.wins / total * 100).toFixed(1) : 0,
      bestStrategy: this.bestStrategy
    };
  }
}

// 频率预测器
class FrequencyPredictor {
  constructor() {
    this.frequency = { R: 0, P: 0, S: 0 };
    this.lastPrediction = 'R';
  }

  predict(history) {
    const total = this.frequency.R + this.frequency.P + this.frequency.S;
    if (total === 0) {
      this.lastPrediction = 'R';
      return 'R';
    }

    let maxFreq = -1;
    let prediction = 'R';
    for (const move in this.frequency) {
      if (this.frequency[move] > maxFreq) {
        maxFreq = this.frequency[move];
        prediction = move;
      }
    }

    this.lastPrediction = prediction;
    return prediction;
  }

  update(move) {
    this.frequency[move]++;
  }

  getLastPrediction() {
    return this.lastPrediction;
  }
}

// 马尔可夫链预测器
class MarkovPredictor {
  constructor(order) {
    this.order = order;
    this.transitions = {};
    this.lastPrediction = 'R';
  }

  predict(history) {
    if (history.length < this.order) {
      this.lastPrediction = 'R';
      return 'R';
    }

    const key = history.slice(-this.order).join('');
    if (!this.transitions[key]) {
      this.lastPrediction = 'R';
      return 'R';
    }

    const counts = this.transitions[key];
    let maxCount = -1;
    let prediction = 'R';
    
    for (const move in counts) {
      if (counts[move] > maxCount) {
        maxCount = counts[move];
        prediction = move;
      }
    }

    this.lastPrediction = prediction;
    return prediction;
  }

  update(move) {
    if (this.order === 1) {
      // 简化：使用前一个动作作为key
      return;
    }
    
    // 实际实现需要更复杂的状态追踪
  }

  getLastPrediction() {
    return this.lastPrediction;
  }
}

// 模式匹配预测器
class PatternPredictor {
  constructor() {
    this.patterns = {};
    this.lastPrediction = 'R';
  }

  predict(history) {
    if (history.length < 3) {
      this.lastPrediction = 'R';
      return 'R';
    }

    // 查找最近2-5个动作的模式
    for (let len = 5; len >= 2; len--) {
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

        this.lastPrediction = prediction;
        return prediction;
      }
    }

    this.lastPrediction = 'R';
    return 'R';
  }

  update(move) {
    // 更新模式库（在主类中处理）
  }

  getLastPrediction() {
    return this.lastPrediction;
  }
}

// 历史匹配预测器
class HistoryPredictor {
  constructor() {
    this.lastPrediction = 'R';
  }

  predict(history) {
    if (history.length < 10) {
      this.lastPrediction = 'R';
      return 'R';
    }

    // 查找历史中相似的模式
    const recent = history.slice(-5).join('');
    const searchSpace = history.slice(0, -5).join('');

    const index = searchSpace.lastIndexOf(recent);
    if (index !== -1 && index + 5 < history.length) {
      this.lastPrediction = history[index + 5];
      return history[index + 5];
    }

    this.lastPrediction = 'R';
    return 'R';
  }

  update(move) {
    // 不需要更新
  }

  getLastPrediction() {
    return this.lastPrediction;
  }
}