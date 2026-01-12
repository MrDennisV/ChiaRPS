/**
 * Test Harness for ZIP Mode
 *
 * Loads a .chiagame file and runs it in the test harness.
 * This simulates how ChiaGaming would load a cartridge.
 */

import { loadChiaGame, type LoadedGame } from './ZipLoader.js';
import { SharedStateManager, type MoveEntry } from './SharedStateManager.js';
import { DebugPanel } from './DebugPanel.js';
import type { GameConfig, IGame } from '../sdk/types.js';

// State
let loadedGame: LoadedGame | null = null;
let aliceGame: IGame | null = null;
let bobGame: IGame | null = null;
let stateManager: SharedStateManager | null = null;

// Debug panel
const debugPanel = new DebugPanel('moveLog');

// UI Elements
const gameSelect = document.getElementById('gameSelect') as HTMLSelectElement;
const loadBtn = document.getElementById('loadBtn');
const zipStatus = document.getElementById('zipStatus');
const aliceGameArea = document.getElementById('aliceGameArea');
const bobGameArea = document.getElementById('bobGameArea');
const aliceStatusEl = document.getElementById('aliceStatus');
const bobStatusEl = document.getElementById('bobStatus');
const clearLogBtn = document.getElementById('clearLogBtn');

function setStatus(message: string, isError = false) {
  if (zipStatus) {
    zipStatus.textContent = message;
    zipStatus.className = isError ? 'zip-status error' : 'zip-status';
  }
}

function updateAliceStatus(message: string) {
  if (aliceStatusEl) aliceStatusEl.textContent = message;
}

function updateBobStatus(message: string) {
  if (bobStatusEl) bobStatusEl.textContent = message;
}

async function loadAndStartGame() {
  const url = gameSelect?.value;
  if (!url) return;

  setStatus('Loading...');

  try {
    // Clean up previous games
    if (aliceGame) {
      aliceGame.destroy();
      aliceGame = null;
    }
    if (bobGame) {
      bobGame.destroy();
      bobGame = null;
    }
    if (aliceGameArea) aliceGameArea.innerHTML = '';
    if (bobGameArea) bobGameArea.innerHTML = '';

    // Load the .chiagame
    loadedGame = await loadChiaGame(url);
    setStatus(`Loaded: ${loadedGame.manifest.name} v${loadedGame.manifest.version}`);

    // Create state manager
    const gameId = `zip-${Date.now()}`;
    stateManager = new SharedStateManager(gameId, false);
    stateManager.onMove((move: MoveEntry) => {
      debugPanel.logMove(move);
    });

    // Create Alice's game
    const aliceConfig: GameConfig = {
      gameId,
      gameArea: aliceGameArea!,
      isPlayer1: true,
      playerNames: { player1: 'Alice', player2: 'Bob' }
    };
    aliceGame = new loadedGame.GameClass(aliceConfig);

    // Create Bob's game
    const bobConfig: GameConfig = {
      gameId,
      gameArea: bobGameArea!,
      isPlayer1: false,
      playerNames: { player1: 'Alice', player2: 'Bob' }
    };
    bobGame = new loadedGame.GameClass(bobConfig);

    // Setup event listeners (simplified - no CLSP execution in ZIP mode)
    setupGameEvents(aliceGame, true, stateManager);
    setupGameEvents(bobGame, false, stateManager);

    // Connect games via state manager
    stateManager.onMove((move: MoveEntry) => {
      if (move.player === 'alice' && bobGame) {
        bobGame.onOpponentMoved({ game_id: gameId, readable_move_hex: move.moveHex });
      } else if (move.player === 'bob' && aliceGame) {
        aliceGame.onOpponentMoved({ game_id: gameId, readable_move_hex: move.moveHex });
      }
    });

    // Start games
    await aliceGame.show();
    await bobGame.show();

    console.log('[ZipTest] Games started!');

  } catch (error) {
    console.error('[ZipTest] Error:', error);
    setStatus(`Error: ${error}`, true);
  }
}

function setupGameEvents(game: IGame, isPlayer1: boolean, stateManager: SharedStateManager) {
  const player = isPlayer1 ? 'alice' : 'bob';
  const updateStatus = isPlayer1 ? updateAliceStatus : updateBobStatus;

  game.on('statusUpdate', (data: { message: string }) => {
    updateStatus(data.message);
  });

  game.on('requestMove', (data: { moveData: { gameId: string; moveHex: string } }) => {
    console.log(`[ZipTest] ${player} requestMove:`, data.moveData.moveHex);

    // Record move
    const moveEntry: MoveEntry = {
      player,
      moveHex: data.moveData.moveHex,
      timestamp: Date.now(),
      moveNumber: stateManager.getMoveCount()
    };
    stateManager.recordMove(moveEntry);

    // Confirm to sender
    setTimeout(() => {
      game.onSelfMove({
        game_id: data.moveData.gameId,
        moveHex: data.moveData.moveHex
      });
    }, 50);
  });

  game.on('requestGameFinish', () => {
    console.log(`[ZipTest] ${player} requestGameFinish`);
    game.onGameFinished({ game_id: '', winner: 'draw' });
  });

  game.on('error', (data: { message: string }) => {
    console.error(`[ZipTest] ${player} error:`, data.message);
  });

  game.on('playSound', (data: { sound: string; volume?: number }) => {
    console.log(`[ZipTest] ${player} playSound:`, data.sound);
  });
}

// Event listeners
loadBtn?.addEventListener('click', loadAndStartGame);

clearLogBtn?.addEventListener('click', () => {
  debugPanel.clear();
});

// Auto-load on page load if game exists
setTimeout(() => {
  setStatus('Ready. Click "Load Game" to test.');
}, 100);
