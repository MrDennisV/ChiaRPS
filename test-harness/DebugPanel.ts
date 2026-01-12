/**
 * DebugPanel - Displays move history and game state
 */

import type { MoveEntry } from './SharedStateManager.js';

export class DebugPanel {
    private container: HTMLElement;

    constructor(containerId: string) {
        const element = document.getElementById(containerId);
        if (!element) {
            throw new Error(`Debug panel container not found: ${containerId}`);
        }
        this.container = element;
    }

    logMove(move: MoveEntry): void {
        const entry = document.createElement('div');
        entry.className = 'log-entry';

        const choiceText = this.getChoiceText(move.moveHex);

        entry.innerHTML = `
            <span class="move-num">#${move.moveNumber}</span>
            <span class="player ${move.player}">${move.player}</span>
            <span class="move-data">${choiceText} (${move.moveHex})</span>
            <span class="sync-status">✓</span>
        `;

        this.container.appendChild(entry);
        this.container.scrollTop = this.container.scrollHeight;
    }

    logResult(result: string): void {
        const entry = document.createElement('div');
        entry.className = 'log-entry';
        entry.innerHTML = `
            <span class="move-num">--</span>
            <span class="player">RESULT</span>
            <span class="move-data">${result}</span>
        `;
        this.container.appendChild(entry);
        this.container.scrollTop = this.container.scrollHeight;
    }

    clear(): void {
        this.container.innerHTML = '';
    }

    private getChoiceText(moveHex: string): string {
        const choice = parseInt(moveHex, 16);
        switch (choice) {
            case 1: return 'Rock ✊';
            case 2: return 'Paper ✋';
            case 3: return 'Scissors ✌️';
            case 0x80: return 'Reveal';
            default:
                // Try to parse as result
                if (moveHex.length >= 6) {
                    const alice = parseInt(moveHex.substring(0, 2), 16);
                    const bob = parseInt(moveHex.substring(2, 4), 16);
                    let result = parseInt(moveHex.substring(4, 6), 16);
                    if (result >= 128) result = result - 256;

                    const aliceText = this.choiceNumToText(alice);
                    const bobText = this.choiceNumToText(bob);
                    const resultText = result === 0 ? 'Draw' : result === 1 ? 'Alice wins' : 'Bob wins';

                    return `${aliceText} vs ${bobText} = ${resultText}`;
                }
                return `Move: ${moveHex}`;
        }
    }

    private choiceNumToText(choice: number): string {
        switch (choice) {
            case 1: return 'Rock';
            case 2: return 'Paper';
            case 3: return 'Scissors';
            default: return '?';
        }
    }
}
