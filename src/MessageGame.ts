/**
 * MessageGame - Basic ChiaGame Template
 *
 * A 3-move message exchange game that demonstrates:
 * - The handler pattern (nextHandler)
 * - Turn-based flow matching CLSP handlers
 * - Sending and receiving moves
 *
 * Flow (matches CLSP exactly):
 *   Move A: Alice sends first message     -> message_alice_driver_a
 *   Move B: Bob sends response            -> message_bob_driver_b
 *   Move C: Alice sends final message     -> message_alice_driver_c
 *   Game ends
 *
 * This mirrors the CLSP structure in clsp/message_generate.clinc
 */

import { GameBase } from '../sdk/GameBase.js';
import { stringToHex, hexToString } from '../sdk/utils.js';
import type { GameConfig } from '../sdk/types.js';

// Import template and styles
import template from './template.html?raw';
import styles from './styles.css?raw';

export class MessageGame extends GameBase {
    // DOM elements
    private elements: Record<string, HTMLElement | null> = {};

    // Handler pattern - controls game flow (mirrors CLSP handlers)
    private nextHandler: {
        fn: (data?: any) => void;
        source: 'opponent_moved' | 'game_message' | 'user_action';
    } | null = null;

    // Track whose turn it is
    private isMyTurn: boolean = false;


    constructor(config: GameConfig) {
        super(config);
        this.template = template;
        this.styles = styles;
    }

    // =========================================================================
    // Required GameBase methods
    // =========================================================================

    cacheElements(): void {
        this.elements = {
            messagesList: this.$('#messagesList'),
            emptyState: this.$('#emptyState'),
            messageInput: this.$('#messageInput') as HTMLInputElement | null,
            sendBtn: this.$('#sendBtn'),
            playerInfo: this.$('#playerInfo'),
            moveCount: this.$('#moveCount'),
            isPlayer1: this.$('#isPlayer1'),
            lastSentHex: this.$('#lastSentHex'),
            lastReceivedHex: this.$('#lastReceivedHex'),
        };
    }

    setupUIEventListeners(): void {
        this.elements.sendBtn?.addEventListener('click', () => this.onUserSendMessage());
        this.elements.messageInput?.addEventListener('keypress', (e: KeyboardEvent) => {
            if (e.key === 'Enter') this.onUserSendMessage();
        });

        if (this.elements.playerInfo) {
            const role = this.isPlayer1 ? 'Player 1 (Alice)' : 'Player 2 (Bob)';
            this.elements.playerInfo.textContent = `You are ${role}`;
        }
        if (this.elements.isPlayer1) {
            this.elements.isPlayer1.textContent = this.isPlayer1 ? 'Yes' : 'No';
        }
    }

    /**
     * Initialize game - mirrors CLSP message_template setup
     */
    initializeGame(): void {
        console.log('MessageGame: initializeGame');

        if (this.isPlayer1) {
            // Alice: starts with message_alice_driver_a (user_action)
            console.log('Alice: Ready to send Move A (first message)');
            this.isMyTurn = true;
            this.updateStatus('Move A: Send your first message!');
            this.enableInput();

            this.nextHandler = {
                fn: (moveHex) => this.message_alice_driver_a(moveHex),
                source: 'user_action'
            };
        } else {
            // Bob: waits for Alice's Move A (opponent_moved)
            console.log('Bob: Waiting for Alice Move A...');
            this.isMyTurn = false;
            this.updateStatus('Waiting for Alice to send first message...');
            this.disableInput();

            this.nextHandler = {
                fn: (moveHex) => this.message_bob_driver_a(moveHex),
                source: 'opponent_moved'
            };
        }
    }

    destroy(): void {
        console.log('MessageGame: destroyed');
        this.elements = {};
        this.nextHandler = null;
    }

    // =========================================================================
    // IGame event handlers
    // =========================================================================

    onOpponentMoved(data: any): void {
        console.log('MessageGame: onOpponentMoved', data);
        if (data.game_id !== this.gameId) return;

        const hex = data.readable_move_hex;
        if (this.elements.lastReceivedHex) {
            this.elements.lastReceivedHex.textContent = hex;
        }
        this.currentMove++;
        this.updateMoveCount();

        if (this.nextHandler && this.nextHandler.source === 'opponent_moved') {
            console.log('Executing handler for opponent_moved');
            this.nextHandler.fn(hex);
        }
    }

    onGameMessage(data: any): void {
        console.log('MessageGame: onGameMessage', data);
    }

    onSelfMove(data: any): void {
        console.log('MessageGame: onSelfMove', data);
        this.currentMove++;
        this.updateMoveCount();
    }

    onGameFinished(data: any): void {
        console.log('MessageGame: onGameFinished', data);
        this.updateStatus('Game finished! All 3 messages exchanged.');
        this.disableInput();
    }

    onGameError(data: any): void {
        console.error('MessageGame: onGameError', data);
        this.updateStatus('Error: ' + data.error);
    }

    // =========================================================================
    // User action handler
    // =========================================================================

    private onUserSendMessage(): void {
        const input = this.elements.messageInput as HTMLInputElement;
        if (!input) return;

        const message = input.value.trim();
        if (!message) return;
        if (!this.isMyTurn) {
            console.log('Not your turn!');
            return;
        }

        const moveHex = stringToHex(message);
        console.log(`User typed: "${message}" -> hex: ${moveHex}`);

        if (this.nextHandler && this.nextHandler.source === 'user_action') {
            input.value = '';
            this.nextHandler.fn(moveHex);
        }
    }

    // =========================================================================
    // ALICE HANDLERS (mirrors CLSP message_alice_driver_*)
    // =========================================================================

    /**
     * Move A: Alice sends first message
     * CLSP: message_alice_driver_a
     */
    private message_alice_driver_a(moveHex: string): void {
        console.log('message_alice_driver_a: Sending Move A', moveHex);

        const message = hexToString(moveHex);

        // UI updates
        this.addMessageToUI(message, moveHex, true, 'Move A');
        this.isMyTurn = false;
        this.disableInput();
        this.updateStatus('Move A sent. Waiting for Bob response...');

        if (this.elements.lastSentHex) {
            this.elements.lastSentHex.textContent = moveHex;
        }

        // Send to framework
        this.requestMove({ gameId: this.gameId, moveHex });

        // Next: wait for Bob's response (Move B)
        this.nextHandler = {
            fn: (responseHex) => this.message_alice_driver_b(responseHex),
            source: 'opponent_moved'
        };
        console.log('Handler set: message_alice_driver_b via opponent_moved');
    }

    /**
     * Alice receives Bob's response (Move B)
     * CLSP: message_alice_driver_b (their-turn handler)
     */
    private message_alice_driver_b(moveHex: string): void {
        console.log('message_alice_driver_b: Received Move B', moveHex);

        const message = hexToString(moveHex);

        // Display Bob's response
        this.addMessageToUI(message, moveHex, false, 'Move B');

        // Now Alice sends final message (Move C)
        this.isMyTurn = true;
        this.enableInput();
        this.updateStatus('Move C: Send your final message!');

        // Next: wait for user to type final message
        this.nextHandler = {
            fn: (finalMoveHex) => this.message_alice_driver_c(finalMoveHex),
            source: 'user_action'
        };
        console.log('Handler set: message_alice_driver_c via user_action');
    }

    /**
     * Move C: Alice sends final message (game ends)
     * CLSP: message_alice_driver_c
     */
    private message_alice_driver_c(moveHex: string): void {
        console.log('message_alice_driver_c: Sending Move C (final)', moveHex);

        const message = hexToString(moveHex);

        // UI updates
        this.addMessageToUI(message, moveHex, true, 'Move C (Final)');
        this.isMyTurn = false;
        this.disableInput();
        this.updateStatus('Game complete! All messages exchanged.');

        if (this.elements.lastSentHex) {
            this.elements.lastSentHex.textContent = moveHex;
        }

        // Send to framework
        this.requestMove({ gameId: this.gameId, moveHex });

        // Game ends - no more handlers
        this.nextHandler = null;
        console.log('Game ended for Alice');

        // Request game finish
        this.requestGameFinish();
    }

    // =========================================================================
    // BOB HANDLERS (mirrors CLSP message_bob_driver_*)
    // =========================================================================

    /**
     * Bob receives Alice's first message (Move A)
     * CLSP: message_bob_driver_a (their-turn handler)
     */
    private message_bob_driver_a(moveHex: string): void {
        console.log('message_bob_driver_a: Received Move A', moveHex);

        const message = hexToString(moveHex);

        // Display Alice's message
        this.addMessageToUI(message, moveHex, false, 'Move A');

        // Now Bob can respond
        this.isMyTurn = true;
        this.enableInput();
        this.updateStatus('Move B: Send your response!');

        // Next: wait for user to type response
        this.nextHandler = {
            fn: (responseMoveHex) => this.message_bob_driver_b(responseMoveHex),
            source: 'user_action'
        };
        console.log('Handler set: message_bob_driver_b via user_action');
    }

    /**
     * Move B: Bob sends response
     * CLSP: message_bob_driver_b
     */
    private message_bob_driver_b(moveHex: string): void {
        console.log('message_bob_driver_b: Sending Move B', moveHex);

        const message = hexToString(moveHex);

        // UI updates
        this.addMessageToUI(message, moveHex, true, 'Move B');
        this.isMyTurn = false;
        this.disableInput();
        this.updateStatus('Move B sent. Waiting for Alice final message...');

        if (this.elements.lastSentHex) {
            this.elements.lastSentHex.textContent = moveHex;
        }

        // Send to framework
        this.requestMove({ gameId: this.gameId, moveHex });

        // Next: wait for Alice's final message (Move C)
        this.nextHandler = {
            fn: (finalMoveHex) => this.message_bob_driver_c(finalMoveHex),
            source: 'opponent_moved'
        };
        console.log('Handler set: message_bob_driver_c via opponent_moved');
    }

    /**
     * Bob receives Alice's final message (Move C) - game ends
     * CLSP: message_bob_driver_c (their-turn handler)
     */
    private message_bob_driver_c(moveHex: string): void {
        console.log('message_bob_driver_c: Received Move C (final)', moveHex);

        const message = hexToString(moveHex);

        // Display Alice's final message
        this.addMessageToUI(message, moveHex, false, 'Move C (Final)');

        this.isMyTurn = false;
        this.disableInput();
        this.updateStatus('Game complete! All messages exchanged.');

        // Game ends - no more handlers
        this.nextHandler = null;
        console.log('Game ended for Bob');
    }

    // =========================================================================
    // UI Helper methods
    // =========================================================================

    private enableInput(): void {
        const input = this.elements.messageInput as HTMLInputElement;
        const btn = this.elements.sendBtn as HTMLButtonElement;
        if (input) {
            input.disabled = false;
            input.focus();
        }
        if (btn) btn.disabled = false;
    }

    private disableInput(): void {
        const input = this.elements.messageInput as HTMLInputElement;
        const btn = this.elements.sendBtn as HTMLButtonElement;
        if (input) input.disabled = true;
        if (btn) btn.disabled = true;
    }

    private addMessageToUI(text: string, hex: string, isSent: boolean, moveLabel: string): void {
        const list = this.elements.messagesList;
        if (!list) return;

        if (this.elements.emptyState) {
            this.elements.emptyState.classList.add('hidden');
        }

        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${isSent ? 'sent' : 'received'}`;

        const senderDiv = document.createElement('div');
        senderDiv.className = 'message-sender';
        senderDiv.textContent = `${moveLabel} - ${isSent ? 'You' : 'Opponent'}`;

        const textDiv = document.createElement('div');
        textDiv.className = 'message-text';
        textDiv.textContent = text;

        const hexDiv = document.createElement('div');
        hexDiv.className = 'message-hex';
        hexDiv.textContent = `hex: ${hex}`;

        msgDiv.appendChild(senderDiv);
        msgDiv.appendChild(textDiv);
        msgDiv.appendChild(hexDiv);

        list.appendChild(msgDiv);
        list.scrollTop = list.scrollHeight;
    }

    private updateMoveCount(): void {
        if (this.elements.moveCount) {
            this.elements.moveCount.textContent = String(this.currentMove);
        }
    }
}

export default MessageGame;
