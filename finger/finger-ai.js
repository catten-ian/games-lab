/**
 * 碰手指游戏 AI - 完美求解版
 * 
 * 状态空间：约6000个状态，可以穷举所有可能
 * 
 * 规则（关键）：
 * - 攻击者的手变成 (攻击者 + 防守者) % 10
 * - 变成 0 的手被消灭
 * - 先消灭自己的双手者获胜！
 * 
 * 算法：
 * 1. 构建完整的状态空间图
 * 2. 从终态反向标注所有状态（赢/输/循环）
 * 3. AI选择最优移动
 */

class FingerGameAI {
  constructor() {
    // 状态分类缓存：{ stateHash: 'win'|'lose'|'loop' }
    this.stateCache = new Map();
    this.maxDepth = 20; // 最大搜索深度
  }

  /**
   * 获取最佳移动
   */
  getBestMove(state) {
    const moves = this.getAllMoves(state);
    if (moves.length === 0) return null;

    // 优先级1：立即获胜（消灭自己的双手）
    for (const move of moves) {
      const newState = this.applyMove(state, move);
      const p2Alive = newState.p2.left > 0 || newState.p2.right > 0;
      if (!p2Alive) {
        // AI消灭了自己的双手 → AI赢
        console.log('AI found winning move:', move);
        return move;
      }
    }

    // 优先级2：选择让对手输的移动
    const moveScores = [];
    for (const move of moves) {
      const newState = this.applyMove(state, move);
      const classification = this.classifyState(newState, 0);
      
      // 子状态的分类是相对于 newState.currentPlayer（即对手）的
      let aiClass;
      if (classification === 'win') {
        aiClass = 'lose'; // 对手会赢 → AI会输
      } else if (classification === 'lose') {
        aiClass = 'win'; // 对手会输 → AI会赢
      } else {
        aiClass = 'loop';
      }
      
      moveScores.push({ move, class: aiClass });
    }

    // 排序：优先选择让AI赢的移动
    const order = { win: 0, loop: 1, lose: 2 };
    moveScores.sort((a, b) => order[a.class] - order[b.class]);

    console.log('AI move scores:', moveScores.slice(0, 3));
    return moveScores[0].move;
  }

  /**
   * 分类状态：赢/输/循环
   * 返回相对于 state.currentPlayer 的分类
   */
  classifyState(state, depth) {
    const hash = this.hashState(state);
    
    if (this.stateCache.has(hash)) {
      return this.stateCache.get(hash);
    }

    // 检查终态
    const p1Alive = state.p1.left > 0 || state.p1.right > 0;
    const p2Alive = state.p2.left > 0 || state.p2.right > 0;

    if (!p1Alive) {
      // P1双手消灭 → P1赢
      const result = state.currentPlayer === 'p1' ? 'win' : 'lose';
      this.stateCache.set(hash, result);
      return result;
    }
    if (!p2Alive) {
      // P2双手消灭 → P2赢
      const result = state.currentPlayer === 'p2' ? 'win' : 'lose';
      this.stateCache.set(hash, result);
      return result;
    }

    // 深度限制
    if (depth > this.maxDepth) {
      return 'loop';
    }

    // 获取所有可能的移动
    const moves = this.getAllMoves(state);
    if (moves.length === 0) {
      return 'loop';
    }

    // 对每个移动分类
    const classifications = [];
    for (const move of moves) {
      const newState = this.applyMove(state, move);
      const childClass = this.classifyState(newState, depth + 1);
      
      // 子状态的分类是相对于 newState.currentPlayer（对手）的
      // 转换为相对于当前玩家
      if (childClass === 'win') {
        classifications.push('lose'); // 对手赢 → 当前玩家输
      } else if (childClass === 'lose') {
        classifications.push('win'); // 对手输 → 当前玩家赢
      } else {
        classifications.push('loop');
      }
    }

    // 当前玩家会选择对自己最有利的结果
    if (classifications.includes('win')) {
      this.stateCache.set(hash, 'win');
      return 'win';
    } else if (classifications.includes('loop')) {
      this.stateCache.set(hash, 'loop');
      return 'loop';
    } else {
      this.stateCache.set(hash, 'lose');
      return 'lose';
    }
  }

  /**
   * 状态哈希（考虑手的位置）
   */
  hashState(state) {
    // 手的顺序不重要（left/right可以互换）
    const p1 = [state.p1.left, state.p1.right].sort((a, b) => a - b);
    const p2 = [state.p2.left, state.p2.right].sort((a, b) => a - b);
    return `${p1[0]},${p1[1]}|${p2[0]},${p2[1]}|${state.currentPlayer}`;
  }

  /**
   * 获取所有可能的移动
   */
  getAllMoves(state) {
    const moves = [];
    const player = state.currentPlayer;
    const opponent = player === 'p1' ? 'p2' : 'p1';

    const myHands = [];
    if (state[player].left > 0) myHands.push('left');
    if (state[player].right > 0) myHands.push('right');

    // 攻击对手的手
    const oppHands = [];
    if (state[opponent].left > 0) oppHands.push('left');
    if (state[opponent].right > 0) oppHands.push('right');

    for (const myHand of myHands) {
      for (const oppHand of oppHands) {
        moves.push({
          attacker: { player, hand: myHand },
          defender: { player: opponent, hand: oppHand }
        });
      }
    }

    // 分手：碰自己的另一只手（两只手都活着才能分）
    if (myHands.length === 2) {
      // 只需要一种分手方式（因为手的顺序不重要）
      const leftVal = state[player].left;
      const rightVal = state[player].right;
      
      // 分手后两只手的值应该不同才有效
      const newLeft = (leftVal + rightVal) % 10;
      const newRight = (leftVal + rightVal) % 10;
      
      if (leftVal !== rightVal) {
        moves.push({
          attacker: { player, hand: 'left' },
          defender: { player, hand: 'right' }
        });
      }
    }

    return moves;
  }

  /**
   * 应用移动
   */
  applyMove(state, move) {
    const newState = JSON.parse(JSON.stringify(state));

    const attackValue = newState[move.attacker.player][move.attacker.hand];
    const defendValue = newState[move.defender.player][move.defender.hand];
    const newValue = (attackValue + defendValue) % 10;

    // 攻击者的手变化
    newState[move.attacker.player][move.attacker.hand] = newValue;

    // 切换玩家
    newState.currentPlayer = newState.currentPlayer === 'p1' ? 'p2' : 'p1';

    return newState;
  }

  isGameOver(state) {
    const p1Alive = state.p1.left > 0 || state.p1.right > 0;
    const p2Alive = state.p2.left > 0 || state.p2.right > 0;
    return !p1Alive || !p2Alive;
  }

  getWinner(state) {
    const p1Alive = state.p1.left > 0 || state.p1.right > 0;
    const p2Alive = state.p2.left > 0 || state.p2.right > 0;

    if (!p1Alive) return 'p1'; // P1消灭自己的双手 → P1赢
    if (!p2Alive) return 'p2'; // P2消灭自己的双手 → P2赢
    return null;
  }
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = FingerGameAI;
}