/**
 * GameBase - Base class for all ChiaGame cartridges
 *
 * Provides:
 * - Shadow DOM encapsulation for style isolation
 * - Event emitter for communication with the console
 * - Move handling and restore functionality
 * - Sound playback helpers
 */

import { EventEmitter } from './EventEmitter.js';
import type { GameConfig, MoveRecord, IGame } from './types.js';

export abstract class GameBase extends EventEmitter implements IGame {
    protected gameId: string;
    protected isPlayer1: boolean;
    protected playerNames: { player1: string; player2: string };
    protected container: HTMLElement;

    // Shadow DOM
    protected shadowRoot: ShadowRoot | null = null;
    protected gameContainer: HTMLElement | null = null;

    // Template and styles - set by subclass
    protected template: string = '';
    protected styles: string = '';

    // Sound configuration - set by subclass
    protected gameSoundPaths: Record<string, string> = {};
    protected backgroundMusicPath: string = '';
    protected loadedSounds: Map<string, HTMLAudioElement> = new Map();
    protected backgroundMusic: HTMLAudioElement | null = null;

    // Move tracking
    protected currentMove: number = -1;

    // Restore mode flag - when true, skip animations and framework calls
    protected isRestoring: boolean = false;

    // Pending move - for simultaneous selection patterns
    protected pendingMove: string | null = null;

    constructor(config: GameConfig) {
        super();
        this.container = config.gameArea;
        this.gameId = config.gameId;
        this.isPlayer1 = config.isPlayer1;
        this.playerNames = config.playerNames;
    }

    // =====================================
    // Abstract methods - MUST be implemented by game
    // =====================================

    /** Clean up resources when game is destroyed */
    abstract destroy(): void;

    /** Cache DOM element references after render */
    abstract cacheElements(): void;

    /** Set up UI event listeners (clicks, etc.) */
    abstract setupUIEventListeners(): void;

    /** Initialize game state and set up first handler */
    abstract initializeGame(): void;

    /** Handle opponent's move */
    abstract onOpponentMoved(data: any): void;

    /** Handle game message (e.g., card dealing) */
    abstract onGameMessage(data: any): void;

    /** Handle confirmation of own move */
    abstract onSelfMove(data: any): void;

    /** Handle game finished event */
    abstract onGameFinished(data: any): void;

    /** Handle game error */
    abstract onGameError(data: any): void;

    /** Optional: Handle peer-to-peer message */
    onPeerMessage?(data: any): void;

    // =====================================
    // DOM Query helpers
    // =====================================

    /** Query single element from Shadow DOM */
    protected $(selector: string): HTMLElement | null {
        return this.shadowRoot?.querySelector(selector) ?? null;
    }

    /** Query all elements from Shadow DOM */
    protected $$(selector: string): NodeListOf<HTMLElement> {
        if (this.shadowRoot) {
            return this.shadowRoot.querySelectorAll(selector);
        }
        return document.createDocumentFragment().querySelectorAll(selector);
    }

    // =====================================
    // Event emission helpers (communicate with console)
    // =====================================

    /** Update status message in console UI */
    protected updateStatus(message: string): void {
        if (this.isRestoring) return;
        this.emit('statusUpdate', { message });
    }

    /** Request game to finish */
    protected requestGameFinish(): void {
        this.emit('requestGameFinish', { gameId: this.gameId });
    }

    /** Request a move to be processed */
    protected requestMove(moveData: { gameId: string; moveHex: string }): void {
        if (this.isRestoring) {
            this.currentMove++;
            return;
        }
        this.emit('requestMove', { moveData });
    }

    /** Broadcast message to peer */
    protected broadcastMessage(type: string, data: any): void {
        this.emit('broadcastMessage', { type, data });
    }

    /** Emit error */
    protected emitError(message: string): void {
        this.emit('error', { message });
    }

    // =====================================
    // Animation and sound helpers
    // =====================================

    /** Check if animations should run (false during restore) */
    protected shouldAnimate(): boolean {
        return !this.isRestoring;
    }

    /**
     * Play a sound effect
     * Uses internal audio by default. Override or use emitPlaySound()
     * if you want the HOST to handle audio (for muting during recovery, etc.)
     */
    protected playSound(soundName: string): void {
        if (this.isRestoring) return;

        const audio = this.loadedSounds.get(soundName);
        if (audio) {
            audio.currentTime = 0;
            audio.play().catch(err => console.warn('Sound play failed:', err));
        }
    }

    /**
     * Emit playSound event to HOST (optional)
     * Use this instead of playSound() if you want the HOST to control audio.
     * Useful for: muting during recovery, global volume control, etc.
     */
    protected emitPlaySound(soundName: string, volume: number = 1.0): void {
        if (this.isRestoring) return;
        this.emit('playSound', { sound: soundName, volume });
    }

    /** Load sound effects from paths */
    protected loadSounds(): void {
        if (!this.gameSoundPaths) return;

        Object.entries(this.gameSoundPaths).forEach(([name, path]) => {
            const audio = new Audio(path);
            audio.preload = 'auto';
            this.loadedSounds.set(name, audio);
        });
        console.log('Game sounds loaded');
    }

    /** Load and play background music */
    protected loadBackgroundMusic(): void {
        if (!this.backgroundMusicPath) return;

        this.backgroundMusic = new Audio(this.backgroundMusicPath);
        this.backgroundMusic.loop = true;
        this.backgroundMusic.volume = 0.3;
        // Don't auto-play - browser policies require user interaction
    }

    /** Unload all sounds */
    protected unloadSounds(): void {
        this.loadedSounds.forEach(audio => {
            audio.pause();
            audio.src = '';
        });
        this.loadedSounds.clear();

        if (this.backgroundMusic) {
            this.backgroundMusic.pause();
            this.backgroundMusic.src = '';
            this.backgroundMusic = null;
        }
    }

    // =====================================
    // Pending move helpers
    // =====================================

    /** Store a move for later processing */
    protected setPendingMove(moveHex: string): void {
        this.pendingMove = moveHex;
    }

    /** Get and clear pending move */
    protected consumePendingMove(): string | null {
        const move = this.pendingMove;
        this.pendingMove = null;
        return move;
    }

    /** Check if there's a pending move */
    protected hasPendingMove(): boolean {
        return this.pendingMove !== null;
    }

    // =====================================
    // Render and lifecycle
    // =====================================

    /** Render template into Shadow DOM with isolated styles */
    protected async renderWithShadowDOM(): Promise<void> {
        const existingShadowRoot = this.container.shadowRoot;

        if (existingShadowRoot) {
            // Reuse existing Shadow DOM (rematch scenario)
            console.log('Reusing existing Shadow DOM');
            this.shadowRoot = existingShadowRoot;
            while (this.shadowRoot.firstChild) {
                this.shadowRoot.removeChild(this.shadowRoot.firstChild);
            }
        } else {
            // Create new Shadow DOM
            this.shadowRoot = this.container.attachShadow({ mode: 'open' });
        }

        // Inject isolated styles
        if (this.styles) {
            const style = document.createElement('style');
            style.textContent = this.styles;
            this.shadowRoot.appendChild(style);
        }

        // Create and inject game container with template
        this.gameContainer = document.createElement('div');
        this.gameContainer.className = 'game-container';
        this.gameContainer.innerHTML = this.template;
        this.shadowRoot.appendChild(this.gameContainer);
    }

    /** Restore game state from move history */
    async restore(moveHistory: MoveRecord[]): Promise<void> {
        console.log(`GameBase->restore: ${moveHistory.length} moves`);

        if (!moveHistory || moveHistory.length === 0) {
            console.log('No move history to restore');
            return;
        }

        // Iterate through move history
        while (this.currentMove < moveHistory.length - 1) {
            const nextIndex = this.currentMove + 1;
            const move = moveHistory[nextIndex];

            console.log(`Restoring move ${nextIndex}: ${move.type}`);

            // Access nextHandler through 'any' since it's private in subclasses
            const nextHandler = (this as any).nextHandler;

            if (nextHandler) {
                await nextHandler.fn(move.moveHex);

                // Handle game messages
                if (move.gameMessage && nextHandler?.source === 'game_message') {
                    await nextHandler.fn(move.gameMessage);
                }
            } else {
                console.warn(`No handler for move ${nextIndex} - stopping restore`);
                break;
            }
        }

        console.log(`Game state restored! Total moves: ${moveHistory.length}`);
    }

    /** Main lifecycle method - shows the game */
    async show(): Promise<void> {
        console.log(`GameBase->show, GameId: ${this.gameId}`);

        try {
            // Render with Shadow DOM
            await this.renderWithShadowDOM();

            // Cache elements and setup listeners
            this.cacheElements();
            this.setupUIEventListeners();

            // Load sounds
            this.loadSounds();
            this.loadBackgroundMusic();

            // Initialize game
            this.initializeGame();

        } catch (error) {
            console.error('Error in GameBase.show():', error);
            throw error;
        }
    }
}
