import { BOARD_SIZE, applyMove, getLegalMoves } from './engine.js';

const DEPTH_BY_DIFFICULTY = {
  easy: 1,
  medium: 3,
  hard: 5,
};

function evaluateBoard(state, aiPlayer) {
  if (state.winner === aiPlayer) return 100000;
  if (state.winner === 'draw') return 0;
  if (state.winner !== null) return -100000;

  let score = 0;
  const board = state.board;

  for (let r = 0; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      const piece = board[r][c];
      if (!piece) continue;

      const sign = piece.player === aiPlayer ? 1 : -1;
      let val = piece.king ? 330 : 100;

      // Center control bonus
      if (r >= 2 && r <= 5 && c >= 2 && c <= 5) {
        val += piece.king ? 18 : 12;
      }

      if (!piece.king) {
        // Advancement toward promotion
        const progress = piece.player === 1 ? BOARD_SIZE - 1 - r : r;
        val += progress * 6;

        // Back-row defense bonus
        if ((piece.player === 1 && r === BOARD_SIZE - 1) || (piece.player === 2 && r === 0)) {
          val += 14;
        }
      }

      score += sign * val;
    }
  }

  return score;
}

function orderMoves(moves) {
  return [...moves].sort((a, b) => {
    const scoreA = a.captured.length * 100 + (a.promotes ? 40 : 0);
    const scoreB = b.captured.length * 100 + (b.promotes ? 40 : 0);
    return scoreB - scoreA;
  });
}

function minimax(state, depth, alpha, beta, maximizing, aiPlayer) {
  if (depth === 0 || state.winner !== null) {
    const base = evaluateBoard(state, aiPlayer);
    if (base > 90000) return base + depth;
    if (base < -90000) return base - depth;
    return base;
  }

  const moves = orderMoves(getLegalMoves(state));
  if (moves.length === 0) {
    return evaluateBoard(state, aiPlayer);
  }

  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      const next = applyMove(state, move);
      const val = minimax(next, depth - 1, alpha, beta, false, aiPlayer);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const move of moves) {
    const next = applyMove(state, move);
    const val = minimax(next, depth - 1, alpha, beta, true, aiPlayer);
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}

export function chooseAIMove(state, difficulty = 'medium') {
  const moves = getLegalMoves(state);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  if (difficulty === 'easy') {
    const idx = Math.floor(Math.random() * moves.length);
    return moves[idx];
  }

  const aiPlayer = state.turn;
  const depth = DEPTH_BY_DIFFICULTY[difficulty] ?? 3;
  const ordered = orderMoves(moves);

  let bestScore = -Infinity;
  let bestMoves = [];

  for (const move of ordered) {
    const next = applyMove(state, move);
    const score = minimax(next, depth - 1, -Infinity, Infinity, false, aiPlayer);
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
