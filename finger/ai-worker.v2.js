/**
 * Finger Game AI Worker
 * 在独立线程中运行，避免阻塞主线程
 */

// 内联 AI 代码
class FingerGameAI {
  constructor() {
    this.maxDepth = 4;
    this.timeout = 2000;
    this.startTime = 0;
    this.stateClassification = new Map();
  }

  getBestMove(state) {
    this.startTime = Date.now();
    this.stateClassification.clear();
    
    const moves = this.getAllMoves(state);
    if (moves.length === 0) return null;

    const moveScores = [];
    for (const move of moves) {
      if (Date.now() - this.startTime > this.timeout) {
        return moves[0];
      }
      
      const newState = this.applyMove(state, move);
      const classification = this.classifyState(newState);
      
      let aiClassification;
      if (classification.type === 'win') {
        aiClassification = { type: 'lose', distance: classification.distance };
      } else if (classification.type === 'lose') {
        aiClassification = { type: 'win', distance: classification.distance };
      } else {
        aiClassification = { type: 'loop', distance: Infinity };
      }
      
      moveScores.push({
        move,
        classification: aiClassification.type,
        distance: aiClassification.distance
      });
    }

    moveScores.sort((a, b) => {
      if (a.classification !== b.classification) {
        const order = { win: 0, loop: 1, lose: 2 };
        return order[a.classification] - order[b.classification];
      }
      
      if (a.classification === 'win') {
        return a.distance - b.distance;
      } else if (a.classification === 'lose') {
        return b.distance - a.distance;
      }
      
      return 0;
    });

    return moveScores[0].move;
  }

  classifyState(state) {
    const hash = this.hashState(state);
    
    if (this.stateClassification.has(hash)) {
      return this.stateClassification.get(hash);
    }

    const p1Alive = state.p1.left > 0 || state.p1.right > 0;
    const p2Alive = state.p2.left > 0 || state.p2.right > 0;

    if (!p2Alive) {
      return state.currentPlayer === 'p2' ? { type: 'win', distance: 0 } : { type: 'lose', distance: 0 };
    }
    if (!p1Alive) {
      return state.currentPlayer === 'p1' ? { type: 'win', distance: 0 } : { type: 'lose', distance: 0 };
    }

    const result = this.classifyStateRecursive(state, new Set(), 0);
    this.stateClassification.set(hash, result);
    return result;
  }

  classifyStateRecursive(state, visited, depth) {
    if (Date.now() - this.startTime > this.timeout) {
      return { type: 'loop', distance: Infinity };
    }
    
    if (depth > this.maxDepth) {
      return { type: 'loop', distance: Infinity };
    }

    const hash = this.hashState(state);
    if (visited.has(hash)) {
      return { type: 'loop', distance: Infinity };
    }
    visited.add(hash);

    const p1Alive = state.p1.left > 0 || state.p1.right > 0;
    const p2Alive = state.p2.left > 0 || state.p2.right > 0;

    if (!p2Alive) {
      return state.currentPlayer === 'p2' ? { type: 'win', distance: 0 } : { type: 'lose', distance: 0 };
    }
    if (!p1Alive) {
      return state.currentPlayer === 'p1' ? { type: 'win', distance: 0 } : { type: 'lose', distance: 0 };
    }

    const moves = this.getAllMoves(state);
    if (moves.length === 0) {
      return { type: 'loop', distance: Infinity };
    }

    const classifications = [];
    for (const move of moves) {
      const newState = this.applyMove(state, move);
      const result = this.classifyStateRecursive(newState, new Set(visited), depth + 1);
      
      if (result.type === 'win') {
        classifications.push({ type: 'lose', distance: result.distance + 1 });
      } else if (result.type === 'lose') {
        classifications.push({ type: 'win', distance: result.distance + 1 });
      } else {
        classifications.push({ type: 'loop', distance: Infinity });
      }
    }

    const wins = classifications.filter(c => c.type === 'win');
    const loops = classifications.filter(c => c.type === 'loop');
    const loses = classifications.filter(c => c.type === 'lose');

    if (wins.length > 0) {
      const minWin = wins.reduce((a, b) => a.distance < b.distance ? a : b);
      return minWin;
    } else if (loops.length > 0) {
      return { type: 'loop', distance: Infinity };
    } else {
      const maxLose = loses.reduce((a, b) => a.distance > b.distance ? a : b);
      return maxLose;
    }
  }

  hashState(state) {
    const p1 = [state.p1.left, state.p1.right].sort((a, b) => a - b);
    const p2 = [state.p2.left, state.p2.right].sort((a, b) => a - b);
    return `${p1[0]},${p1[1]}|${p2[0]},${p2[1]}|${state.currentPlayer}`;
  }

  getAllMoves(state) {
    const moves = [];
    const player = state.currentPlayer;
    const opponent = player === 'p1' ? 'p2' : 'p1';

    const myHands = [];
    if (state[player].left > 0) myHands.push('left');
    if (state[player].right > 0) myHands.push('right');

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

    if (myHands.length === 2) {
      moves.push({
        attacker: { player, hand: 'left' },
        defender: { player, hand: 'right' }
      });
      moves.push({
        attacker: { player, hand: 'right' },
        defender: { player, hand: 'left' }
      });
    }

    return moves;
  }

  applyMove(state, move) {
    const newState = JSON.parse(JSON.stringify(state));
    const attackValue = newState[move.attacker.player][move.attacker.hand];
    const defendValue = newState[move.defender.player][move.defender.hand];
    const newValue = (attackValue + defendValue) % 10;
    newState[move.attacker.player][move.attacker.hand] = newValue;
    newState.currentPlayer = newState.currentPlayer === 'p1' ? 'p2' : 'p1';
    return newState;
  }
}

// 创建 AI 实例
const ai = new FingerGameAI();

// 监听主线程消息
self.onmessage = function(e) {
  const { type, data } = e.data;
  
  if (type === 'init') {
    // 发送 ready 消息
    self.postMessage({ type: 'ready' });
  } else if (type === 'getBestMove') {
    const startTime = Date.now();
    const move = ai.getBestMove(data.state);
    const elapsed = Date.now() - startTime;
    
    self.postMessage({
      type: 'moveResult',
      data: {
        move: move,
        elapsed: elapsed
      }
    });
  }
};
