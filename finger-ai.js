/**
 * 碰手指游戏 AI
 * 
 * 使用 Minimax + Alpha-Beta 剪枝算法
 * 
 * 游戏规则：
 * - 双方双手初始为1
 * - 轮流用自己的手碰对方的手
 * - 数字变为两数之和的个位数
 * - 先让两只手都变成0的一方获胜
 */

class FingerGameAI {
  constructor() {
    this.maxDepth = 6; // 搜索深度
    this.nodesEvaluated = 0;
  }

  /**
   * 获取最佳移动
   * @param {Object} state - 当前状态 {p1: {left, right}, p2: {left, right}, currentPlayer}
   * @returns {Object} - 最佳移动 {attacker: {player, hand}, defender: {player, hand}}
   */
  getBestMove(state) {
    this.nodesEvaluated = 0;
    const startTime = Date.now();
    
    const result = this.minimax(state, this.maxDepth, -Infinity, Infinity, true);
    
    const elapsed = Date.now() - startTime;
    console.log(`AI evaluated ${this.nodesEvaluated} nodes in ${elapsed}ms`);
    
    return result.move;
  }

  /**
   * Minimax + Alpha-Beta 剪枝
   */
  minimax(state, depth, alpha, beta, isMaximizing) {
    this.nodesEvaluated++;
    
    // 终止条件
    if (depth === 0 || this.isGameOver(state)) {
      return { score: this.evaluate(state), move: null };
    }
    
    const moves = this.getAllMoves(state);
    
    if (moves.length === 0) {
      return { score: this.evaluate(state), move: null };
    }
    
    let bestMove = moves[0];
    
    if (isMaximizing) {
      // AI (Player 2) 最大化
      let maxScore = -Infinity;
      
      for (const move of moves) {
        const newState = this.applyMove(state, move);
        const result = this.minimax(newState, depth - 1, alpha, beta, false);
        
        if (result.score > maxScore) {
          maxScore = result.score;
          bestMove = move;
        }
        
        alpha = Math.max(alpha, result.score);
        if (beta <= alpha) break; // 剪枝
      }
      
      return { score: maxScore, move: bestMove };
    } else {
      // Player 1 最小化
      let minScore = Infinity;
      
      for (const move of moves) {
        const newState = this.applyMove(state, move);
        const result = this.minimax(newState, depth - 1, alpha, beta, true);
        
        if (result.score < minScore) {
          minScore = result.score;
          bestMove = move;
        }
        
        beta = Math.min(beta, result.score);
        if (beta <= alpha) break; // 剪枝
      }
      
      return { score: minScore, move: bestMove };
    }
  }

  /**
   * 评估函数
   * 正数 = AI 优势，负数 = Player 1 优势
   */
  evaluate(state) {
    const p1Hands = [state.p1.left, state.p1.right].filter(v => v > 0);
    const p2Hands = [state.p2.left, state.p2.right].filter(v => v > 0);
    
    // 游戏结束
    if (p1Hands.length === 0) return 10000; // AI 赢
    if (p2Hands.length === 0) return -10000; // Player 1 赢
    
    let score = 0;
    
    // 手的数量
    score += (p2Hands.length - p1Hands.length) * 100;
    
    // 手的总值
    const p1Sum = p1Hands.reduce((a, b) => a + b, 0);
    const p2Sum = p2Hands.reduce((a, b) => a + b, 0);
    score += (p2Sum - p1Sum) * 10;
    
    // 接近 5 的手（可以造成更多伤害）
    for (const hand of p2Hands) {
      if (hand === 5) score += 20;
      else if (hand >= 4) score += 10;
    }
    for (const hand of p1Hands) {
      if (hand === 5) score -= 20;
      else if (hand >= 4) score -= 10;
    }
    
    // 可以一击必杀的机会
    for (const myHand of p2Hands) {
      for (const oppHand of p1Hands) {
        if ((myHand + oppHand) % 10 === 0) {
          score += 50; // 可以消灭对手一只手
        }
      }
    }
    
    return score;
  }

  /**
   * 获取所有可能的移动
   */
  getAllMoves(state) {
    const moves = [];
    const player = state.currentPlayer;
    const opponent = player === 'p1' ? 'p2' : 'p1';
    
    // 获取当前玩家的可用手
    const myHands = [];
    if (state[player].left > 0) myHands.push('left');
    if (state[player].right > 0) myHands.push('right');
    
    // 获取对手的可用手
    const oppHands = [];
    if (state[opponent].left > 0) oppHands.push('left');
    if (state[opponent].right > 0) oppHands.push('right');
    
    // 生成所有可能的攻击组合
    for (const myHand of myHands) {
      for (const oppHand of oppHands) {
        moves.push({
          attacker: { player, hand: myHand },
          defender: { player: opponent, hand: oppHand }
        });
      }
    }
    
    return moves;
  }

  /**
   * 应用移动，返回新状态
   */
  applyMove(state, move) {
    const newState = JSON.parse(JSON.stringify(state));
    
    const attackValue = newState[move.attacker.player][move.attacker.hand];
    const defendValue = newState[move.defender.player][move.defender.hand];
    
    const newValue = (attackValue + defendValue) % 10;
    newState[move.defender.player][move.defender.hand] = newValue;
    
    // 切换玩家
    newState.currentPlayer = newState.currentPlayer === 'p1' ? 'p2' : 'p1';
    
    return newState;
  }

  /**
   * 检查游戏是否结束
   */
  isGameOver(state) {
    const p1Alive = state.p1.left > 0 || state.p1.right > 0;
    const p2Alive = state.p2.left > 0 || state.p2.right > 0;
    return !p1Alive || !p2Alive;
  }

  /**
   * 获取游戏结果
   */
  getWinner(state) {
    const p1Alive = state.p1.left > 0 || state.p1.right > 0;
    const p2Alive = state.p2.left > 0 || state.p2.right > 0;
    
    if (!p1Alive) return 'p2';
    if (!p2Alive) return 'p1';
    return null;
  }
}
