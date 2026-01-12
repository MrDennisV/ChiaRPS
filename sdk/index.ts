/**
 * ChiaGame SDK
 *
 * This module exports everything needed to develop a ChiaGame cartridge.
 */

// Core classes
export { EventEmitter } from './EventEmitter.js';
export { GameBase } from './GameBase.js';

// Types
export type {
    GameConfig,
    MoveRecord,
    CartridgeAssets,
    OpponentMovedData,
    GameMessageData,
    SelfMoveData,
    GameFinishedData,
    GameErrorData,
    IGame
} from './types.js';

// Utilities
export {
    hexToBytes,
    bytesToHex,
    numberToHex,
    hexToNumber,
    randomHex,
    sleep,
    formatAmount,
    parseAmount,
    stringToHex,
    hexToString
} from './utils.js';

// Chia Wallet SDK wrapper
export { ChiaSdk } from './ChiaSdk.js';

// CLVM Runner for executing CLSP programs
export { CLVMRunner, getCLVMRunner, getInitializedCLVMRunner } from './CLVMRunner.js';
export type {
    MyTurnResult,
    TheirTurnResult,
    ValidatorResult,
    GameConfig as CLVMGameConfig
} from './CLVMRunner.js';
