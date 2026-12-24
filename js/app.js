import { NBA_TEAMS, getTeamByAbbr } from './teams.js';
import {
  applyMove,
  createInitialState,
  getLegalMoves,
  getLegalMovesForPiece,
} from './engine.js';
import { chooseAIMove } from './ai.js';
import {
  closeGameOverDialog,
  renderBoard,
  renderHUD,
  renderMatchupPreview,
  renderTeamPickers,
  showGameOverDialog,
} from './ui.js';
import {
  playCaptureSound,
  playKingSound,
  playMoveSound,
  playWinSound,
  toggleMute,
} from './sound.js';

const appState = {
  mode: 'ai', // 'ai' | 'pvp'
  difficulty: 'medium', // 'easy' | 'medium' | 'hard'
  conference: 'ALL', // 'ALL' | 'East' | 'West'
  p1Team: getTeamByAbbr('LAL'),
  p2Team: getTeamByAbbr('BOS'),
  is3D: true,
  gameState: null,
  selectedPos: null,
  aiThinking: false,
  aiTimerId: null,
};

const setupScreen = document.getElementById('setup-screen');
const gameScreen = document.getElementById('game-screen');
const gameControls = document.getElementById('game-controls');
const difficultyGroup = document.getElementById('difficulty-group');
const boardStage = document.getElementById('board-stage');
const btnViewMode = document.getElementById('btn-view-mode');
const btnSound = document.getElementById('btn-sound');

function clearAITimer() {
  if (appState.aiTimerId !== null) {
    clearTimeout(appState.aiTimerId);
    appState.aiTimerId = null;
  }
  appState.aiThinking = false;
}

function updateSetupUI() {
  difficultyGroup.hidden = appState.mode !== 'ai';
  renderMatchupPreview({
    p1Team: appState.p1Team,
    p2Team: appState.p2Team,
    mode: appState.mode,
  });
  renderTeamPickers({
    conference: appState.conference,
    p1Team: appState.p1Team,
    p2Team: appState.p2Team,
    onSelect: (playerNum, team) => {
      if (playerNum === 1 && team.abbr !== appState.p2Team.abbr) {
        appState.p1Team = team;
      } else if (playerNum === 2 && team.abbr !== appState.p1Team.abbr) {
        appState.p2Team = team;
      }
      updateSetupUI();
    },
  });
}

function pickRandomTeam(excludeAbbr) {
  const pool = NBA_TEAMS.filter((t) => t.abbr !== excludeAbbr);
  return pool[Math.floor(Math.random() * pool.length)];
}

function renderGame() {
  const state = appState.gameState;
  const legalMoves = getLegalMoves(state);
  const selectedMoves = appState.selectedPos
    ? getLegalMovesForPiece(state, appState.selectedPos.r, appState.selectedPos.c)
    : [];
  const interactive =
    state.winner === null &&
    !appState.aiThinking &&
    !(appState.mode === 'ai' && state.turn === 2);

  renderHUD({
    state,
    p1Team: appState.p1Team,
    p2Team: appState.p2Team,
    mode: appState.mode,
    aiThinking: appState.aiThinking,
    hasMandatoryCapture: legalMoves.some((m) => m.captured.length > 0),
  });

  renderBoard({
    state,
    p1Team: appState.p1Team,
    p2Team: appState.p2Team,
    selectedPos: appState.selectedPos,
    legalMoves,
    selectedMoves,
    interactive,
    onSquareClick: handleSquareClick,
  });
}

function executeMove(move) {
  appState.gameState = applyMove(appState.gameState, move);
  appState.selectedPos = null;

  if (appState.gameState.winner !== null) {
    playWinSound();
  } else if (appState.gameState.lastMove?.promotes) {
    playKingSound();
  } else if (move.captured.length > 0) {
    playCaptureSound();
  } else {
    playMoveSound();
  }

  renderGame();

  if (appState.gameState.winner !== null) {
    setTimeout(() => {
      showGameOverDialog({
        winner: appState.gameState.winner,
        drawReason: appState.gameState.drawReason,
        p1Team: appState.p1Team,
        p2Team: appState.p2Team,
        mode: appState.mode,
      });
    }, 280);
    return;
  }

  if (appState.mode === 'ai' && appState.gameState.turn === 2) {
    scheduleAIMove();
  }
}

function scheduleAIMove() {
  appState.aiThinking = true;
  renderGame();

  appState.aiTimerId = setTimeout(() => {
    appState.aiTimerId = null;
    const move = chooseAIMove(appState.gameState, appState.difficulty);
    appState.aiThinking = false;
    if (move) {
      executeMove(move);
    } else {
      renderGame();
    }
  }, 360);
}

function handleSquareClick(r, c) {
  const state = appState.gameState;
  if (!state || state.winner !== null || appState.aiThinking) return;
  if (appState.mode === 'ai' && state.turn === 2) return;

  if (appState.selectedPos) {
    const moves = getLegalMovesForPiece(state, appState.selectedPos.r, appState.selectedPos.c);
    const chosen = moves.find((m) => m.to.r === r && m.to.c === c);
    if (chosen) {
      executeMove(chosen);
      return;
    }
  }

  const piece = state.board[r][c];
  if (piece && piece.player === state.turn) {
    const moves = getLegalMovesForPiece(state, r, c);
    if (moves.length > 0) {
      if (appState.selectedPos && appState.selectedPos.r === r && appState.selectedPos.c === c) {
        appState.selectedPos = null;
      } else {
        appState.selectedPos = { r, c };
      }
      renderGame();
      return;
    }
  }

  if (appState.selectedPos) {
    appState.selectedPos = null;
    renderGame();
  }
}

function startGame() {
  clearAITimer();
  closeGameOverDialog();
  appState.gameState = createInitialState();
  appState.selectedPos = null;

  setupScreen.hidden = true;
  gameScreen.hidden = false;
  gameControls.hidden = false;

  renderGame();
}

function backToLobby() {
  clearAITimer();
  closeGameOverDialog();
  gameScreen.hidden = true;
  gameControls.hidden = true;
  setupScreen.hidden = false;
  updateSetupUI();
}

function bindEvents() {
  document.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.mode = btn.dataset.mode;
      document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));
      updateSetupUI();
    });
  });

  document.querySelectorAll('[data-difficulty]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.difficulty = btn.dataset.difficulty;
      document
        .querySelectorAll('[data-difficulty]')
        .forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  document.querySelectorAll('[data-conf]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.conference = btn.dataset.conf;
      document.querySelectorAll('[data-conf]').forEach((b) => b.classList.toggle('is-active', b === btn));
      updateSetupUI();
    });
  });

  document.getElementById('btn-random-p1').addEventListener('click', () => {
    appState.p1Team = pickRandomTeam(appState.p2Team.abbr);
    updateSetupUI();
  });

  document.getElementById('btn-random-p2').addEventListener('click', () => {
    appState.p2Team = pickRandomTeam(appState.p1Team.abbr);
    updateSetupUI();
  });

  document.getElementById('btn-start').addEventListener('click', startGame);
  document.getElementById('btn-restart').addEventListener('click', startGame);
  document.getElementById('btn-rematch').addEventListener('click', startGame);
  document.getElementById('btn-lobby').addEventListener('click', backToLobby);
  document.getElementById('btn-dialog-lobby').addEventListener('click', backToLobby);

  btnViewMode.addEventListener('click', () => {
    appState.is3D = !appState.is3D;
    boardStage.classList.toggle('is-3d', appState.is3D);
    btnViewMode.textContent = appState.is3D ? 'Widok: 3D' : 'Widok: 2D';
    btnViewMode.setAttribute('aria-pressed', String(appState.is3D));
  });

  btnSound.addEventListener('click', () => {
    const muted = toggleMute();
    btnSound.textContent = muted ? 'Dźwięk: OFF' : 'Dźwięk: ON';
    btnSound.setAttribute('aria-pressed', String(muted));
  });
}

bindEvents();
updateSetupUI();
