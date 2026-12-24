import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NBA_TEAMS } from '../js/teams.js';
import {
  BOARD_SIZE,
  applyMove,
  countPieces,
  createInitialState,
  getLegalMoves,
} from '../js/engine.js';
import { chooseAIMove } from '../js/ai.js';

function emptyState(turn = 1) {
  return {
    board: Array.from({ length: BOARD_SIZE }, () =>
      Array.from({ length: BOARD_SIZE }, () => null),
    ),
    turn,
    capturedCount: { 1: 0, 2: 0 },
    lastMove: null,
    winner: null,
    drawReason: null,
    movesWithoutCapture: 0,
    moveNumber: 0,
  };
}

test('30 NBA teams exist and all 30 local SVG logos are valid', async () => {
  assert.equal(NBA_TEAMS.length, 30);
  const abbrs = new Set(NBA_TEAMS.map((t) => t.abbr));
  assert.equal(abbrs.size, 30);

  for (const team of NBA_TEAMS) {
    const svg = await readFile(resolve(process.cwd(), team.logo), 'utf8');
    assert.ok(svg.includes('<svg'), `Logo ${team.abbr} should contain <svg`);
    assert.ok(svg.length > 100, `Logo ${team.abbr} should be non-trivial SVG`);
  }
});

test('initial board setup has 12 pieces each and 7 legal opening moves', () => {
  const state = createInitialState();
  const counts = countPieces(state.board);
  assert.equal(counts[1].total, 12);
  assert.equal(counts[2].total, 12);
  assert.equal(state.turn, 1);

  const moves = getLegalMoves(state);
  assert.equal(moves.length, 7);
});

test('mandatory capture and backward capture for regular piece', () => {
  const state = emptyState(1);
  state.board[3][2] = { player: 1, king: false };
  state.board[4][3] = { player: 2, king: false };
  state.board[5][0] = { player: 1, king: false }; // has simple move, must be blocked by mandatory capture

  const moves = getLegalMoves(state);
  assert.equal(moves.length, 1);
  assert.deepEqual(moves[0].from, { r: 3, c: 2 });
  assert.deepEqual(moves[0].to, { r: 5, c: 4 });
  assert.deepEqual(moves[0].captured, [{ r: 4, c: 3 }]);
});

test('multi-capture enforces majority rule', () => {
  const state = emptyState(1);
  // Piece A can capture 1 enemy
  state.board[5][0] = { player: 1, king: false };
  state.board[4][1] = { player: 2, king: false };

  // Piece B can capture 2 enemies in chain
  state.board[6][5] = { player: 1, king: false };
  state.board[5][4] = { player: 2, king: false };
  state.board[3][4] = { player: 2, king: false };

  const moves = getLegalMoves(state);
  assert.equal(moves.length, 1);
  assert.deepEqual(moves[0].from, { r: 6, c: 5 });
  assert.equal(moves[0].captured.length, 2);
  assert.deepEqual(moves[0].to, { r: 2, c: 5 });
});

test('promotion to king and flying king movement & long-range capture', () => {
  const state = emptyState(1);
  state.board[1][2] = { player: 1, king: false };
  state.board[6][7] = { player: 2, king: false };

  const promoMove = getLegalMoves(state).find((m) => m.to.r === 0 && m.to.c === 1);
  assert.ok(promoMove);
  assert.equal(promoMove.promotes, true);

  const afterPromo = applyMove(state, promoMove);
  assert.equal(afterPromo.board[0][1].king, true);

  // Test flying king capture
  const kingState = emptyState(1);
  kingState.board[0][1] = { player: 1, king: true };
  kingState.board[3][4] = { player: 2, king: false };

  const kingMoves = getLegalMoves(kingState);
  // Can land on (4,5), (5,6), (6,7)
  assert.equal(kingMoves.length, 3);
  assert.ok(kingMoves.every((m) => m.captured.length === 1));
});

test('winning condition triggers when opponent loses last piece', () => {
  const state = emptyState(1);
  state.board[4][3] = { player: 1, king: false };
  state.board[3][4] = { player: 2, king: false };

  const [capture] = getLegalMoves(state);
  const next = applyMove(state, capture);
  assert.equal(next.winner, 1);
  assert.equal(next.capturedCount[1], 1);
});

test('AI chooses valid moves on easy, medium, and hard difficulties', () => {
  const state = createInitialState();
  for (const level of ['easy', 'medium', 'hard']) {
    const move = chooseAIMove(state, level);
    assert.ok(move, `AI (${level}) should return a move`);
    const next = applyMove(state, move);
    assert.equal(next.turn, 2);
  }
});
