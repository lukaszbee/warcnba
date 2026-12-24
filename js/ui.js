import { BOARD_SIZE, countPieces, isDarkSquare } from './engine.js';
import { NBA_TEAMS } from './teams.js';

const FILES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

function darkenHex(hex, factor = 0.55) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#111111';
  const r = Math.max(0, Math.floor(parseInt(clean.slice(0, 2), 16) * factor));
  const g = Math.max(0, Math.floor(parseInt(clean.slice(2, 4), 16) * factor));
  const b = Math.max(0, Math.floor(parseInt(clean.slice(4, 6), 16) * factor));
  return `rgb(${r}, ${g}, ${b})`;
}

export function renderMatchupPreview({ p1Team, p2Team, mode }) {
  const p1El = document.getElementById('preview-p1');
  const p2El = document.getElementById('preview-p2');
  const p2Title = document.getElementById('p2-picker-title');

  p2Title.textContent = mode === 'ai' ? 'Komputer (Góra)' : 'Gracz 2 (Góra)';

  p1El.style.setProperty('--team-color', p1Team.primaryColor);
  p1El.innerHTML = `
    <img src="${p1Team.logo}" alt="${p1Team.city} ${p1Team.name}" />
    <div>
      <div class="preview-role">Gracz 1 • Dół</div>
      <div class="preview-name">${p1Team.city} ${p1Team.name}</div>
    </div>
  `;

  p2El.classList.add('is-right');
  p2El.style.setProperty('--team-color', p2Team.primaryColor);
  p2El.innerHTML = `
    <img src="${p2Team.logo}" alt="${p2Team.city} ${p2Team.name}" />
    <div>
      <div class="preview-role">${mode === 'ai' ? 'Komputer' : 'Gracz 2'} • Góra</div>
      <div class="preview-name">${p2Team.city} ${p2Team.name}</div>
    </div>
  `;
}

export function renderTeamPickers({ conference, p1Team, p2Team, onSelect }) {
  const teams =
    conference === 'ALL'
      ? NBA_TEAMS
      : NBA_TEAMS.filter((t) => t.conference === conference);

  const renderGrid = (containerId, playerNum, selectedTeam, forbiddenTeam) => {
    const container = document.getElementById(containerId);
    container.innerHTML = '';

    for (const team of teams) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'team-tile';
      btn.style.setProperty('--team-color', team.primaryColor);
      btn.title = `${team.city} ${team.name} (${team.conference})`;

      const isSelected = team.abbr === selectedTeam.abbr;
      const isForbidden = team.abbr === forbiddenTeam.abbr;

      if (isSelected) btn.classList.add('is-selected');
      if (isForbidden) btn.disabled = true;

      btn.setAttribute('aria-selected', String(isSelected));
      btn.innerHTML = `
        <img src="${team.logo}" alt="${team.abbr}" loading="lazy" />
        <span>${team.abbr}</span>
      `;
      btn.addEventListener('click', () => onSelect(playerNum, team));
      container.appendChild(btn);
    }
  };

  renderGrid('team-grid-p1', 1, p1Team, p2Team);
  renderGrid('team-grid-p2', 2, p2Team, p1Team);
}

export function renderHUD({ state, p1Team, p2Team, mode, aiThinking, hasMandatoryCapture }) {
  const counts = countPieces(state.board);
  const hudP1 = document.getElementById('hud-p1');
  const hudP2 = document.getElementById('hud-p2');
  const statusEl = document.getElementById('turn-status');

  hudP1.style.setProperty('--team-color', p1Team.primaryColor);
  hudP1.classList.toggle('is-active', state.turn === 1 && state.winner === null);
  hudP1.innerHTML = `
    <img src="${p1Team.logo}" alt="${p1Team.abbr}" />
    <div>
      <div class="player-card-name">${p1Team.name} (G1)</div>
      <div class="player-card-stats">Pionki: ${counts[1].total} • Zbite: ${state.capturedCount[1]}</div>
    </div>
  `;

  hudP2.classList.add('is-right');
  hudP2.style.setProperty('--team-color', p2Team.primaryColor);
  hudP2.classList.toggle('is-active', state.turn === 2 && state.winner === null);
  hudP2.innerHTML = `
    <img src="${p2Team.logo}" alt="${p2Team.abbr}" />
    <div>
      <div class="player-card-name">${p2Team.name} (${mode === 'ai' ? 'AI' : 'G2'})</div>
      <div class="player-card-stats">Pionki: ${counts[2].total} • Zbite: ${state.capturedCount[2]}</div>
    </div>
  `;

  statusEl.classList.remove('is-capture');
  if (state.winner === 'draw') {
    statusEl.textContent = `Remis (${state.drawReason})`;
  } else if (state.winner !== null) {
    const winTeam = state.winner === 1 ? p1Team : p2Team;
    statusEl.textContent = `Wygrywa ${winTeam.name}!`;
  } else if (aiThinking) {
    statusEl.textContent = `${p2Team.abbr} (AI) myśli…`;
  } else {
    const activeTeam = state.turn === 1 ? p1Team : p2Team;
    if (hasMandatoryCapture) {
      statusEl.classList.add('is-capture');
      statusEl.textContent = `Ruch: ${activeTeam.abbr} • Obowiązkowe bicie!`;
    } else {
      statusEl.textContent = `Ruch: ${activeTeam.abbr}`;
    }
  }
}

export function renderBoard({
  state,
  p1Team,
  p2Team,
  selectedPos,
  legalMoves,
  selectedMoves,
  interactive,
  onSquareClick,
}) {
  const boardEl = document.getElementById('board');
  boardEl.innerHTML = '';

  const mandatoryFromKeys = new Set(
    legalMoves
      .filter((m) => m.captured.length > 0)
      .map((m) => `${m.from.r},${m.from.c}`),
  );

  const movableFromKeys = new Set(legalMoves.map((m) => `${m.from.r},${m.from.c}`));

  const targetMap = new Map();
  const pathStepKeys = new Set();
  for (const move of selectedMoves) {
    const key = `${move.to.r},${move.to.c}`;
    targetMap.set(key, move);
    if (move.path.length > 1) {
      for (let i = 0; i < move.path.length - 1; i += 1) {
        pathStepKeys.add(`${move.path[i].r},${move.path[i].c}`);
      }
    }
  }

  for (let r = 0; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      const dark = isDarkSquare(r, c);
      const key = `${r},${c}`;
      const piece = state.board[r][c];
      const targetMove = targetMap.get(key);

      const sq = document.createElement('button');
      sq.type = 'button';
      sq.className = `square${dark ? ' is-dark' : ''}`;
      sq.dataset.r = String(r);
      sq.dataset.c = String(c);
      sq.setAttribute('aria-label', `${FILES[c]}${BOARD_SIZE - r}`);

      if (state.lastMove) {
        if (state.lastMove.from.r === r && state.lastMove.from.c === c) {
          sq.classList.add('is-last-from');
        }
        if (state.lastMove.to.r === r && state.lastMove.to.c === c) {
          sq.classList.add('is-last-to');
        }
      }

      const isSelected = selectedPos && selectedPos.r === r && selectedPos.c === c;
      if (isSelected) sq.classList.add('is-selected');

      if (targetMove) {
        sq.classList.add('is-target', 'is-clickable');
        if (targetMove.captured.length > 0) {
          sq.classList.add('is-capture-target');
        }
      } else if (pathStepKeys.has(key)) {
        sq.classList.add('is-path-step');
      }

      if (interactive && piece && piece.player === state.turn && movableFromKeys.has(key)) {
        sq.classList.add('is-clickable');
      }

      if (c === 0) {
        const rank = document.createElement('span');
        rank.className = 'coord-rank';
        rank.textContent = String(BOARD_SIZE - r);
        sq.appendChild(rank);
      }

      if (r === BOARD_SIZE - 1) {
        const file = document.createElement('span');
        file.className = 'coord-file';
        file.textContent = FILES[c];
        sq.appendChild(file);
      }

      if (piece) {
        const team = piece.player === 1 ? p1Team : p2Team;
        const pieceEl = document.createElement('div');
        pieceEl.className = `piece${piece.king ? ' is-king' : ''}`;
        if (interactive && mandatoryFromKeys.has(key)) {
          pieceEl.classList.add('is-mandatory');
        }
        pieceEl.style.setProperty('--piece-color', team.primaryColor);
        pieceEl.style.setProperty('--piece-accent', team.secondaryColor);
        pieceEl.style.setProperty('--piece-edge', darkenHex(team.primaryColor, 0.52));

        const img = document.createElement('img');
        img.src = team.logo;
        img.alt = `${team.abbr}${piece.king ? ' damka' : ''}`;
        img.draggable = false;
        pieceEl.appendChild(img);

        if (piece.king) {
          const crown = document.createElement('span');
          crown.className = 'king-crown';
          crown.textContent = '★';
          crown.setAttribute('aria-hidden', 'true');
          pieceEl.appendChild(crown);
        }

        sq.appendChild(pieceEl);
      }

      if (dark) {
        sq.addEventListener('click', () => onSquareClick(r, c));
      }

      boardEl.appendChild(sq);
    }
  }
}

export function showGameOverDialog({ winner, drawReason, p1Team, p2Team, mode }) {
  const dialog = document.getElementById('gameover-dialog');
  const logoWrap = document.getElementById('dialog-logo');
  const titleEl = document.getElementById('dialog-title');
  const subtitleEl = document.getElementById('dialog-subtitle');

  if (winner === 'draw') {
    logoWrap.innerHTML = '';
    titleEl.textContent = 'Remis!';
    subtitleEl.textContent = drawReason || 'Partia zakończyła się remisem.';
  } else {
    const winTeam = winner === 1 ? p1Team : p2Team;
    const label = winner === 1 ? 'Gracz 1' : mode === 'ai' ? 'Komputer (AI)' : 'Gracz 2';
    logoWrap.innerHTML = `<img src="${winTeam.logo}" alt="${winTeam.name}" />`;
    titleEl.textContent = `${winTeam.city} ${winTeam.name} wygrywają!`;
    subtitleEl.textContent = `Zwycięzca: ${label}`;
  }

  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) dialog.showModal();
  }
}

export function closeGameOverDialog() {
  const dialog = document.getElementById('gameover-dialog');
  if (dialog.open) dialog.close();
}
