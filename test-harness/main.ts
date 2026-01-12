/**
 * Test Harness Entry Point
 *
 * Creates two game instances (Alice and Bob) in split-screen mode
 * and connects them through MockFramework and SharedStateManager.
 */

import { MessageGame } from '../src/MessageGame.js';
import { SharedStateManager, type MoveEntry } from './SharedStateManager.js';
import { MockFramework } from './MockFramework.js';
import { DebugPanel } from './DebugPanel.js';
import type { GameConfig } from '../sdk/types.js';

// Generate unique game ID
const gameId = `test-${Date.now()}`;

// Create shared state manager (not using BroadcastChannel in split-screen mode)
const stateManager = new SharedStateManager(gameId, false);

// Create debug panel
const debugPanel = new DebugPanel('moveLog');

// Track moves for debug
stateManager.onMove((move: MoveEntry) => {
    debugPanel.logMove(move);
});

// Get game areas
const aliceGameArea = document.getElementById('aliceGameArea');
const bobGameArea = document.getElementById('bobGameArea');

if (!aliceGameArea || !bobGameArea) {
    throw new Error('Game areas not found');
}

// Create Alice's game (Player 1)
const aliceConfig: GameConfig = {
    gameId,
    gameArea: aliceGameArea,
    isPlayer1: true,
    playerNames: { player1: 'Alice', player2: 'Bob' }
};

const aliceGame = new MessageGame(aliceConfig);

// Create Bob's game (Player 2)
const bobConfig: GameConfig = {
    gameId,
    gameArea: bobGameArea,
    isPlayer1: false,
    playerNames: { player1: 'Alice', player2: 'Bob' }
};

const bobGame = new MessageGame(bobConfig);

// Status update handlers
const aliceStatusEl = document.getElementById('aliceStatus');
const bobStatusEl = document.getElementById('bobStatus');

const updateAliceStatus = (message: string) => {
    if (aliceStatusEl) aliceStatusEl.textContent = message;
};

const updateBobStatus = (message: string) => {
    if (bobStatusEl) bobStatusEl.textContent = message;
};

// Create mock frameworks
new MockFramework(
    aliceGame,
    true,
    gameId,
    stateManager,
    updateAliceStatus
);

new MockFramework(
    bobGame,
    false,
    gameId,
    stateManager,
    updateBobStatus
);

// Initialize games
async function init() {
    console.log('Initializing test harness...');

    await aliceGame.show();
    await bobGame.show();

    console.log('Games initialized!');
}

// Reset button handler
const resetBtn = document.getElementById('resetBtn');
resetBtn?.addEventListener('click', async () => {
    console.log('Resetting games...');

    // Destroy current games
    aliceGame.destroy();
    bobGame.destroy();

    // Clear state
    stateManager.reset();
    debugPanel.clear();

    // Reinitialize
    await aliceGame.show();
    await bobGame.show();

    console.log('Games reset!');
});

// Clear log button
const clearLogBtn = document.getElementById('clearLogBtn');
clearLogBtn?.addEventListener('click', () => {
    debugPanel.clear();
});

// Start
init().catch(console.error);
