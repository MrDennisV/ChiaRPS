/**
 * SharedStateManager - Synchronizes game state between Alice and Bob
 *
 * Uses BroadcastChannel for communication between tabs/instances.
 * In split-screen mode, both games share the same manager instance.
 */

export interface MoveEntry {
    player: 'alice' | 'bob';
    moveHex: string;
    timestamp: number;
    moveNumber: number;
}

type MoveListener = (move: MoveEntry) => void;

export class SharedStateManager {
    private channel: BroadcastChannel | null = null;
    private moves: MoveEntry[] = [];
    private listeners: MoveListener[] = [];
    constructor(gameId: string, useBroadcastChannel: boolean = false) {

        if (useBroadcastChannel && typeof BroadcastChannel !== 'undefined') {
            this.channel = new BroadcastChannel(`chiagame-${gameId}`);
            this.channel.onmessage = (event) => {
                this.handleMessage(event.data);
            };
        }
    }

    private handleMessage(data: any): void {
        if (data.type === 'move') {
            // Avoid duplicates
            if (!this.moves.find(m => m.timestamp === data.move.timestamp)) {
                this.moves.push(data.move);
                this.notifyListeners(data.move);
            }
        } else if (data.type === 'reset') {
            this.moves = [];
        }
    }

    recordMove(move: MoveEntry): void {
        this.moves.push(move);

        // Broadcast to other tabs
        if (this.channel) {
            this.channel.postMessage({ type: 'move', move });
        }

        // Notify local listeners
        this.notifyListeners(move);
    }

    onMove(listener: MoveListener): void {
        this.listeners.push(listener);
    }

    offMove(listener: MoveListener): void {
        const index = this.listeners.indexOf(listener);
        if (index !== -1) {
            this.listeners.splice(index, 1);
        }
    }

    private notifyListeners(move: MoveEntry): void {
        this.listeners.forEach(listener => {
            try {
                listener(move);
            } catch (error) {
                console.error('Error in move listener:', error);
            }
        });
    }

    getAllMoves(): MoveEntry[] {
        return [...this.moves];
    }

    getMoveCount(): number {
        return this.moves.length;
    }

    reset(): void {
        this.moves = [];

        if (this.channel) {
            this.channel.postMessage({ type: 'reset' });
        }
    }

    destroy(): void {
        if (this.channel) {
            this.channel.close();
            this.channel = null;
        }
        this.listeners = [];
        this.moves = [];
    }
}
