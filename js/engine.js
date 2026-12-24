export const BOARD_SIZE = 8;

const ALL_DIRS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export function isDarkSquare(r, c) {
  return (r + c) % 2 === 1;
}

export function inBounds(r, c) {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
}

export function createInitialBoard() {
  const board = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null),
  );

  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      if (isDarkSquare(r, c)) {
        board[r][c] = { player: 2, king: false };
      }
    }
  }

  for (let r = 5; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      if (isDarkSquare(r, c)) {
        board[r][c] = { player: 1, king: false };
      }
    }
  }

  return board;
}

export function createInitialState() {
  return {
    board: createInitialBoard(),
    turn: 1,
    capturedCount: { 1: 0, 2: 0 },
    lastMove: null,
    winner: null,
    drawReason: null,
    movesWithoutCapture: 0,
    moveNumber: 0,
  };
}

export function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function cloneState(state) {
  return {
    board: cloneBoard(state.board),
    turn: state.turn,
    capturedCount: { ...state.capturedCount },
    lastMove: state.lastMove
      ? {
          ...state.lastMove,
          from: { ...state.lastMove.from },
          to: { ...state.lastMove.to },
          path: state.lastMove.path.map((p) => ({ ...p })),
          captured: state.lastMove.captured.map((p) => ({ ...p })),
        }
      : null,
    winner: state.winner,
    drawReason: state.drawReason,
    movesWithoutCapture: state.movesWithoutCapture,
    moveNumber: state.moveNumber,
  };
}

export function countPieces(board) {
  const counts = {
    1: { men: 0, kings: 0, total: 0 },
    2: { men: 0, kings: 0, total: 0 },
  };
  for (let r = 0; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      const cell = board[r][c];
      if (!cell) continue;
      counts[cell.player].total += 1;
      if (cell.king) counts[cell.player].kings += 1;
      else counts[cell.player].men += 1;
    }
  }
  return counts;
}

function getPromotionRow(player) {
  return player === 1 ? 0 : BOARD_SIZE - 1;
}

function findCapturesFrom(board, r, c, piece, alreadyCapturedSet) {
  const sequences = [];

  if (!piece.king) {
    for (const [dr, dc] of ALL_DIRS) {
      const mr = r + dr;
      const mc = c + dc;
      const lr = r + 2 * dr;
      const lc = c + 2 * dc;
      if (!inBounds(lr, lc)) continue;

      const mid = board[mr][mc];
      const key = `${mr},${mc}`;
      if (!mid || mid.player === piece.player || alreadyCapturedSet.has(key)) continue;
      if (board[lr][lc] !== null) continue;

      const nextBoard = cloneBoard(board);
      nextBoard[r][c] = null;
      nextBoard[lr][lc] = { ...piece };

      const nextCaptured = new Set(alreadyCapturedSet);
      nextCaptured.add(key);

      const subSequences = findCapturesFrom(nextBoard, lr, lc, piece, nextCaptured);
      if (subSequences.length === 0) {
        sequences.push({
          path: [{ r: lr, c: lc }],
          captured: [{ r: mr, c: mc }],
        });
      } else {
        for (const sub of subSequences) {
          sequences.push({
            path: [{ r: lr, c: lc }, ...sub.path],
            captured: [{ r: mr, c: mc }, ...sub.captured],
          });
        }
      }
    }
  } else {
    for (const [dr, dc] of ALL_DIRS) {
      let nr = r + dr;
      let nc = c + dc;
      let enemyPos = null;

      while (inBounds(nr, nc)) {
        const cell = board[nr][nc];
        const key = `${nr},${nc}`;
        if (cell) {
          if (cell.player === piece.player || alreadyCapturedSet.has(key)) {
            break;
          }
          enemyPos = { r: nr, c: nc };
          break;
        }
        nr += dr;
        nc += dc;
      }

      if (!enemyPos) continue;

      const enemyKey = `${enemyPos.r},${enemyPos.c}`;
      let lr = enemyPos.r + dr;
      let lc = enemyPos.c + dc;

      while (inBounds(lr, lc)) {
        if (board[lr][lc] !== null) break;

        const nextBoard = cloneBoard(board);
        nextBoard[r][c] = null;
        nextBoard[lr][lc] = { ...piece };

        const nextCaptured = new Set(alreadyCapturedSet);
        nextCaptured.add(enemyKey);

        const subSequences = findCapturesFrom(nextBoard, lr, lc, piece, nextCaptured);
        if (subSequences.length === 0) {
          sequences.push({
            path: [{ r: lr, c: lc }],
            captured: [enemyPos],
          });
        } else {
          for (const sub of subSequences) {
            sequences.push({
              path: [{ r: lr, c: lc }, ...sub.path],
              captured: [enemyPos, ...sub.captured],
            });
          }
        }

        lr += dr;
        lc += dc;
      }
    }
  }

  return sequences;
}

function findSimpleMovesFrom(board, r, c, piece) {
  const moves = [];
  if (!piece.king) {
    const forward = piece.player === 1 ? -1 : 1;
    for (const dc of [-1, 1]) {
      const nr = r + forward;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc] === null) {
        moves.push({
          from: { r, c },
          to: { r: nr, c: nc },
          path: [{ r: nr, c: nc }],
          captured: [],
          promotes: nr === getPromotionRow(piece.player),
        });
      }
    }
  } else {
    for (const [dr, dc] of ALL_DIRS) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc) && board[nr][nc] === null) {
        moves.push({
          from: { r, c },
          to: { r: nr, c: nc },
          path: [{ r: nr, c: nc }],
          captured: [],
          promotes: false,
        });
        nr += dr;
        nc += dc;
      }
    }
  }
  return moves;
}

export function getLegalMoves(state) {
  if (state.winner !== null) return [];

  const { board, turn } = state;
  const captureMoves = [];
  const simpleMoves = [];

  for (let r = 0; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      const piece = board[r][c];
      if (!piece || piece.player !== turn) continue;

      const captures = findCapturesFrom(board, r, c, piece, new Set());
      for (const cap of captures) {
        const dest = cap.path[cap.path.length - 1];
        captureMoves.push({
          from: { r, c },
          to: dest,
          path: cap.path,
          captured: cap.captured,
          promotes: !piece.king && dest.r === getPromotionRow(piece.player),
        });
      }

      if (captureMoves.length === 0) {
        simpleMoves.push(...findSimpleMovesFrom(board, r, c, piece));
      }
    }
  }

  if (captureMoves.length > 0) {
    const maxCaptured = Math.max(...captureMoves.map((m) => m.captured.length));
    return captureMoves.filter((m) => m.captured.length === maxCaptured);
  }

  return simpleMoves;
}

export function getLegalMovesForPiece(state, r, c) {
  return getLegalMoves(state).filter((m) => m.from.r === r && m.from.c === c);
}

export function applyMove(state, move) {
  const next = cloneState(state);
  const piece = next.board[move.from.r][move.from.c];
  if (!piece || piece.player !== state.turn) {
    throw new Error('Invalid move: no matching piece at source square');
  }

  next.board[move.from.r][move.from.c] = null;
  for (const cap of move.captured) {
    next.board[cap.r][cap.c] = null;
  }

  const promoted = !piece.king && move.to.r === getPromotionRow(piece.player);
  next.board[move.to.r][move.to.c] = {
    player: piece.player,
    king: piece.king || promoted,
  };

  if (move.captured.length > 0) {
    next.capturedCount[piece.player] += move.captured.length;
    next.movesWithoutCapture = 0;
  } else if (!piece.king) {
    next.movesWithoutCapture = 0;
  } else {
    next.movesWithoutCapture += 1;
  }

  next.lastMove = {
    ...move,
    promotes: promoted,
  };
  next.moveNumber += 1;
  next.turn = state.turn === 1 ? 2 : 1;

  const counts = countPieces(next.board);
  if (counts[next.turn].total === 0) {
    next.winner = state.turn;
    return next;
  }

  const opponentMoves = getLegalMoves(next);
  if (opponentMoves.length === 0) {
    next.winner = state.turn;
    return next;
  }

  if (next.movesWithoutCapture >= 40) {
    next.winner = 'draw';
    next.drawReason = '40 ruchów damkami bez bicia';
  }

  return next;
}
