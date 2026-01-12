/**
 * MockFramework - Simulates the ChiaGame framework using REAL CLSP handlers
 *
 * This class uses CLVMRunner to execute compiled .hex files,
 * running the actual CLSP handlers and validators.
 */

import type { IGame } from '../sdk/types.js';
import { SharedStateManager, type MoveEntry } from './SharedStateManager.js';
import { getInitializedCLVMRunner, type GameConfig, type MyTurnResult, type TheirTurnResult, type ValidatorResult, type CLVMRunner } from '../sdk/CLVMRunner.js';
import { hexToBytes, bytesToHex } from '../sdk/utils.js';

// Type alias for CLVM Program
type Program = any;

export class MockFramework {
    private game: IGame;
    private isPlayer1: boolean;
    private gameId: string;
    private stateManager: SharedStateManager;
    private onStatusUpdate: (message: string) => void;
    private runner: CLVMRunner | null = null;

    // CLSP state
    private gameConfig: GameConfig | null = null;
    private currentHandler: Program | null = null;
    private currentState: any = null;
    private currentValidator: Program | null = null;  // Current validator program
    private currentValidatorHash: Uint8Array | null = null;
    private currentMaxMoveSize: number = 100;
    private moverShare: number = 0;
    private amount: number = 200;  // Total game amount in mojos

    // Track if we're waiting for a move
    private isMyTurn: boolean = false;

    constructor(
        game: IGame,
        isPlayer1: boolean,
        gameId: string,
        stateManager: SharedStateManager,
        onStatusUpdate: (message: string) => void
    ) {
        this.game = game;
        this.isPlayer1 = isPlayer1;
        this.gameId = gameId;
        this.stateManager = stateManager;
        this.onStatusUpdate = onStatusUpdate;

        this.setupListeners();
        this.initializeCLSP();
    }

    /**
     * Initialize CLSP by loading factory and getting game config
     */
    private async initializeCLSP(): Promise<void> {
        try {
            console.log(`[MockFramework] Loading CLSP factory for ${this.isPlayer1 ? 'Alice' : 'Bob'}...`);

            // Initialize CLVMRunner (loads WASM)
            this.runner = await getInitializedCLVMRunner();

            // Load factory from compiled hex
            const factory = await this.runner.loadProgramFromFile('/clsp/games/message/message_include_message_factory.hex');

            // Run factory to get game configuration
            const configs = this.runner.runFactory(
                factory,
                this.isPlayer1,  // i_am_initiator
                100,             // my_contribution
                100,             // their_contribution
                null             // params
            );

            if (configs.length === 0) {
                throw new Error('Factory returned no game configurations');
            }

            this.gameConfig = configs[0];
            this.currentHandler = this.gameConfig.handler;
            this.currentState = this.gameConfig.initialState;
            this.currentValidator = this.gameConfig.initialValidator;  // Track validator program
            this.currentValidatorHash = this.gameConfig.initialValidatorHash;
            this.currentMaxMoveSize = this.gameConfig.maxMoveSize;
            this.moverShare = this.gameConfig.moverShare;
            this.amount = this.gameConfig.amount;
            this.isMyTurn = this.gameConfig.myTurn;

            console.log(`[MockFramework] CLSP initialized:`);
            console.log(`  - Amount: ${this.amount}`);
            console.log(`  - My turn: ${this.isMyTurn}`);
            console.log(`  - Max move size: ${this.currentMaxMoveSize}`);
            console.log(`  - Handler loaded: ${this.currentHandler !== null}`);
            console.log(`  - Validator loaded: ${this.currentValidator !== null}`);

        } catch (error) {
            console.error('[MockFramework] Failed to initialize CLSP:', error);
            // Fall back to simple mode if CLSP loading fails
            this.gameConfig = null;
        }
    }

    private audioEnabled: boolean = true;

    private setupListeners(): void {
        // Listen for game events
        this.game.on('statusUpdate', (data: { message: string }) => {
            this.onStatusUpdate(data.message);
        });

        this.game.on('requestMove', (data: { moveData: { gameId: string; moveHex: string } }) => {
            this.handleRequestMove(data.moveData);
        });

        this.game.on('requestGameFinish', () => {
            this.handleGameFinish();
        });

        this.game.on('error', (data: { message: string }) => {
            console.error('Game error:', data.message);
        });

        // Listen for playSound events (optional - game may use its own audio)
        this.game.on('playSound', (data: { sound: string; volume?: number }) => {
            if (this.audioEnabled) {
                console.log(`[MockFramework] playSound: ${data.sound} (volume: ${data.volume ?? 1.0})`);
                // In real HOST, this would play the sound
            }
        });

        // Listen for opponent moves from state manager
        this.stateManager.onMove((move: MoveEntry) => {
            // Only process moves from the other player
            if (move.player !== (this.isPlayer1 ? 'alice' : 'bob')) {
                this.deliverOpponentMove(move);
            }
        });
    }

    /**
     * Handle a move request from the game UI
     * This is where we run the my_turn CLSP handler
     */
    private async handleRequestMove(moveData: { gameId: string; moveHex: string }): Promise<void> {
        const player = this.isPlayer1 ? 'alice' : 'bob';
        console.log(`[MockFramework] ${player} requests move:`, moveData.moveHex);

        let readableMoveHex = moveData.moveHex;

        // If we have CLSP handlers loaded, use them
        if (this.runner && this.gameConfig && this.currentHandler && this.isMyTurn) {
            try {
                const localMoveBytes = hexToBytes(moveData.moveHex);

                // STEP 1: Run my_turn DRIVER first to process/transform the move
                const entropy = new Uint8Array(32);
                crypto.getRandomValues(entropy);

                console.log(`[MockFramework] Running my_turn driver...`);

                const result: MyTurnResult = this.runner.runMyTurnHandler(
                    this.currentHandler,
                    localMoveBytes,
                    this.amount,
                    this.moverShare,
                    entropy
                );

                console.log(`[MockFramework] my_turn driver result:`);
                console.log(`  - Handler name: ${result.handlerName}`);
                console.log(`  - Move bytes: ${bytesToHex(result.moveBytes)}`);
                console.log(`  - Max move size: ${result.maxMoveSize}`);
                console.log(`  - Mover share: ${result.moverShare}`);
                console.log(`  - Has their_turn handler: ${result.theirTurnHandler !== null}`);

                // STEP 2: Run VALIDATOR on the move_bytes produced by the driver
                // The validator validates what the driver outputs, not the raw user input
                if (result.myValidator && result.myValidatorHash) {
                    console.log(`[MockFramework] Running validator on driver output...`);
                    console.log(`  - Move size: ${result.moveBytes.length} bytes`);
                    console.log(`  - Max move size: ${this.currentMaxMoveSize}`);

                    const validatorResult: ValidatorResult = this.runner.runValidator(
                        result.myValidator,
                        result.myValidatorHash,
                        result.moveBytes,
                        this.currentMaxMoveSize,
                        this.amount,
                        this.moverShare,
                        this.currentState
                    );

                    console.log(`[MockFramework] Validator result:`);
                    console.log(`  - Move code: ${validatorResult.moveCode} (0=MAKE_MOVE, 1=ACCEPT, 2=SLASH)`);
                    if (validatorResult.errorMessage) {
                        console.log(`  - Error message: ${validatorResult.errorMessage}`);
                    }

                    // Check for SLASH - our move is invalid!
                    if (validatorResult.moveCode === 2) {
                        console.error('[MockFramework] OUR MOVE IS INVALID - would be slashed!');
                        this.game.onGameError({
                            game_id: this.gameId,
                            error: validatorResult.errorMessage || 'Move was rejected by validator'
                        });
                        return;  // Don't send invalid move
                    }
                }

                // The move bytes from the handler is what gets sent
                readableMoveHex = bytesToHex(result.moveBytes);

                // Update state for next move
                this.moverShare = result.moverShare;
                this.currentMaxMoveSize = result.maxMoveSize;
                this.currentState = result.moveBytes;  // State is the move for message game

                // Update validator for THEIR next move (what we'll use to validate their response)
                // theirValidator/theirValidatorHash is the validator for opponent's response
                if (result.theirValidator && result.theirValidatorHash) {
                    this.currentValidator = result.theirValidator;
                    this.currentValidatorHash = result.theirValidatorHash;
                    console.log(`  - Next validator hash: ${bytesToHex(result.theirValidatorHash)}`);
                } else {
                    // No more validators = game ending
                    this.currentValidator = null;
                    this.currentValidatorHash = null;
                }

                // Store the their_turn handler for when we receive opponent's move
                if (result.theirTurnHandler) {
                    this.currentHandler = result.theirTurnHandler;
                } else {
                    // Game might be ending
                    this.currentHandler = null;
                }

                this.isMyTurn = false;

            } catch (error: any) {
                console.error('[MockFramework] Error running my_turn handler:', error);
                const errorMessage = error?.message || String(error);
                this.game.onGameError({
                    game_id: this.gameId,
                    error: `Move error: ${errorMessage}`
                });
                return;
            }
        }

        // Record the move
        const moveEntry: MoveEntry = {
            player,
            moveHex: readableMoveHex,
            timestamp: Date.now(),
            moveNumber: this.stateManager.getMoveCount()
        };

        this.stateManager.recordMove(moveEntry);

        // Confirm the move to the sender
        setTimeout(() => {
            this.game.onSelfMove({
                game_id: this.gameId,
                moveHex: readableMoveHex
            });
        }, 50);
    }

    /**
     * Deliver an opponent's move to this game instance
     * This is where we run the their_turn CLSP handler
     */
    private async deliverOpponentMove(move: MoveEntry): Promise<void> {
        console.log(`[MockFramework] Delivering opponent move to ${this.isPlayer1 ? 'alice' : 'bob'}:`, move);

        let readableHex = move.moveHex;

        // If we have CLSP loaded, run their_turn handler
        // Note: Validator was already run by the SENDER before they sent the move
        if (this.runner && this.gameConfig && this.currentHandler && !this.isMyTurn) {
            try {
                const moveBytes = hexToBytes(move.moveHex);

                // Run the their_turn handler (game logic for receiving opponent's move)
                console.log(`[MockFramework] Running their_turn handler...`);

                const result: TheirTurnResult = this.runner.runTheirTurnHandler(
                    this.currentHandler,
                    this.amount,
                    this.currentState,
                    moveBytes,
                    this.currentValidatorHash!,
                    this.moverShare
                );

                console.log(`[MockFramework] their_turn handler result:`);
                console.log(`  - Kind: ${result.kind} (0=MAKE_MOVE, 1=ACCEPT, 2=SLASH)`);
                console.log(`  - Readable move:`, result.readableMove);
                console.log(`  - Has next handler: ${result.nextHandler !== null}`);

                // Check for SLASH from handler (additional game-specific validation)
                if (result.kind === 2) {
                    console.error('[MockFramework] Move was SLASHED by handler!', result.evidence);
                    this.game.onGameError({
                        game_id: this.gameId,
                        error: 'Move was slashed by opponent'
                    });
                    return;
                }

                // The readable move is what we show to the UI
                if (result.readableMove instanceof Uint8Array) {
                    readableHex = bytesToHex(result.readableMove);
                } else if (typeof result.readableMove === 'string') {
                    readableHex = result.readableMove;
                }

                // Update state
                this.currentState = moveBytes;

                // Store the next handler (my_turn handler for our next move)
                if (result.nextHandler) {
                    this.currentHandler = result.nextHandler;
                    this.isMyTurn = true;
                } else {
                    // No next handler means game is ending
                    this.currentHandler = null;
                    this.isMyTurn = false;
                }

            } catch (error: any) {
                console.error('[MockFramework] Error running their_turn handler:', error);

                // CLVM errors in their_turn handler typically mean invalid opponent move
                const errorMessage = error?.message || String(error);
                if (errorMessage.includes('clvm raise') || errorMessage.includes('CLVM raise')) {
                    console.error('[MockFramework] Opponent move caused CLVM raise - treating as SLASH');
                    this.game.onGameError({
                        game_id: this.gameId,
                        error: 'Opponent sent an invalid move'
                    });
                    return;
                }

                // For other errors, still deliver the raw move (graceful degradation)
                console.warn('[MockFramework] Falling back to raw move delivery');
            }
        } else {
            // No CLSP, just toggle turn
            this.isMyTurn = true;
        }

        // Deliver to game UI
        this.game.onOpponentMoved({
            game_id: this.gameId,
            readable_move_hex: readableHex
        });
    }

    private handleGameFinish(): void {
        console.log(`[MockFramework] Game finished`);

        this.game.onGameFinished({
            game_id: this.gameId,
            winner: 'draw'
        });
    }
}
