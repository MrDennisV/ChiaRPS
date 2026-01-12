/**
 * ChiaGame Cartridge Entry Point
 *
 * This file exports the game class for the .chiagame bundle.
 * The HOST will import this module and instantiate the game.
 */

import { MessageGame } from './MessageGame.js';

// Export the game class as default
export default MessageGame;

// Also export named for flexibility
export { MessageGame };

// Export types if needed by HOST
export type { GameConfig, IGame } from '../sdk/types.js';
