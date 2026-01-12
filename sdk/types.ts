/**
 * Configuration passed to a game when it's instantiated
 */
export interface GameConfig {
    /** Unique identifier for this game session */
    gameId: string;
    /** DOM element where the game should render */
    gameArea: HTMLElement;
    /** True if this player is Player 1 (Alice), false if Player 2 (Bob) */
    isPlayer1: boolean;
    /** Names of both players */
    playerNames: {
        player1: string;
        player2: string;
    };
}

/**
 * Record of a single move in the game
 */
export interface MoveRecord {
    /** Type of move */
    type: 'self_move' | 'opponent_moved' | 'game_message';
    /** Move data encoded as hex string */
    moveHex: string;
    /** Optional entropy for randomization */
    entropy?: string;
    /** Optional additional game message data */
    gameMessage?: string;
    /** When the move occurred */
    timestamp: number;
    /** Sequential move number */
    moveNumber: number;
}

/**
 * Assets loaded from the cartridge bundle
 */
export interface CartridgeAssets {
    /** Audio assets as blob URLs */
    audio: Record<string, string>;
    /** Image assets as blob URLs */
    images: Record<string, string>;
}

/**
 * Data passed when opponent makes a move
 */
export interface OpponentMovedData {
    game_id: string;
    readable_move_hex: string;
}

/**
 * Data passed for game messages
 */
export interface GameMessageData {
    game_id: string;
    message: any;
}

/**
 * Data passed when own move is confirmed
 */
export interface SelfMoveData {
    game_id: string;
    moveHex: string;
}

/**
 * Data passed when game finishes
 */
export interface GameFinishedData {
    game_id: string;
    winner?: 'player1' | 'player2' | 'draw';
    mover_share?: number;
}

/**
 * Data passed when game has an error
 */
export interface GameErrorData {
    game_id: string;
    error: string;
}

/**
 * Interface that all games must implement
 */
export interface IGame {
    show(): Promise<void>;
    destroy(): void;
    restore(moves: MoveRecord[]): Promise<void>;

    onOpponentMoved(data: OpponentMovedData): void;
    onGameMessage(data: GameMessageData): void;
    onSelfMove(data: SelfMoveData): void;
    onGameFinished(data: GameFinishedData): void;
    onGameError(data: GameErrorData): void;

    on(event: string, listener: Function): void;
    off(event: string, listener: Function): void;
    emit(event: string, data?: any): boolean;
}
