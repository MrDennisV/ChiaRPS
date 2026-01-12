# ChiaGame Template

Template for developing ChiaGame cartridges (.chiagame files).

## Quick Start

```bash
# Clone this template (or use "Use this template" on GitHub)
git clone https://github.com/ChiaGaming/ChiaGameTemplate my-game
cd my-game

# Install dependencies
npm install

# Run test harness (split-screen Alice & Bob)
npm run dev:test

# Build the cartridge
npm run build
```

## What is this?

This is a starter template for creating games that run in the ChiaGaming console. Think of it like a "game cartridge" - you build your game here, package it as a `.chiagame` file, and it can be loaded into the console.

The included **MessageGame** is a minimal example showing how to:
- Send moves between players
- Receive opponent moves
- Display data in the UI

## Project Structure

```
ChiaGameTemplate/
├── src/                    # Your game code
│   ├── MessageGame.ts         # Example game (replace with yours)
│   ├── template.html          # Game UI template
│   └── styles.css             # Game styles
│
├── sdk/                    # ChiaGame SDK
│   ├── GameBase.ts            # Base class to extend
│   ├── types.ts               # TypeScript interfaces
│   ├── EventEmitter.ts        # Event system
│   └── utils.ts               # Utility functions
│
├── test-harness/           # Testing environment
│   ├── index.html             # Test harness UI
│   ├── main.ts                # Bootstrap
│   ├── MockFramework.ts       # Simulates game console
│   ├── SharedStateManager.ts  # Syncs Alice & Bob
│   └── DebugPanel.ts          # Debug logging
│
├── clsp/                   # Chialisp contracts
│   ├── *.clsp                 # Contract sources
│   └── *.hex                  # Compiled contracts
│
├── scripts/
│   └── package.ts          # Creates .chiagame file
│
├── manifest.json           # Cartridge metadata
└── package.json
```

## Creating Your Game

1. **Extend GameBase**

```typescript
import { GameBase } from '../sdk/GameBase.js';
import type { GameConfig } from '../sdk/types.js';

export class MyGame extends GameBase {
    constructor(config: GameConfig) {
        super(config);
        this.template = myTemplate;
        this.styles = myStyles;
    }

    // Required methods
    cacheElements(): void { /* Cache DOM elements */ }
    setupUIEventListeners(): void { /* Setup click handlers, etc */ }
    initializeGame(): void { /* Start the game */ }
    destroy(): void { /* Cleanup */ }

    // Event handlers - called by the framework
    onOpponentMoved(data: any): void { /* Opponent made a move */ }
    onGameMessage(data: any): void { /* Game message received */ }
    onSelfMove(data: any): void { /* Your move was confirmed */ }
    onGameFinished(data: any): void { /* Game ended */ }
    onGameError(data: any): void { /* Error occurred */ }
}
```

2. **Send and Receive Moves**

```typescript
// Send a move (converts string to hex)
const moveHex = stringToHex('Hello!');
this.requestMove({ gameId: this.gameId, moveHex });

// Receive a move (in onOpponentMoved)
onOpponentMoved(data: any): void {
    const message = hexToString(data.readable_move_hex);
    console.log('Opponent said:', message);
}
```

3. **Update manifest.json**

```json
{
  "id": "my-game",
  "version": 1,
  "name": "My Game",
  "description": "Description of your game",
  "author": "Your Name",
  "entryPoint": "game.js",
  "contractPath": "clsp/my_game.hex",
  "sdkVersion": "1.0.0"
}
```

## Testing

The test harness shows Alice and Bob side-by-side:

```bash
npm run dev:test
```

- Type messages on either side
- See real-time synchronization
- Debug panel shows move history with hex values

## Building

```bash
npm run build
```

This creates `messagegame.chiagame` - a ZIP file containing everything needed to load your game in the console.

## SDK Reference

### GameBase Methods

| Method | Description |
|--------|-------------|
| `$(selector)` | Query element in Shadow DOM |
| `$$(selector)` | Query all elements |
| `requestMove(data)` | Send move to framework |
| `requestGameFinish()` | End the game |
| `updateStatus(msg)` | Update status display |
| `playSound(name)` | Play a sound effect |

### Utility Functions (sdk/utils.ts)

| Function | Description |
|----------|-------------|
| `stringToHex(str)` | Convert string to hex |
| `hexToString(hex)` | Convert hex to string |
| `numberToHex(num)` | Convert number to hex |
| `hexToNumber(hex)` | Convert hex to number |

### Event Handlers

| Handler | When Called |
|---------|-------------|
| `onOpponentMoved(data)` | Opponent made a move |
| `onGameMessage(data)` | Game message received |
| `onSelfMove(data)` | Own move confirmed |
| `onGameFinished(data)` | Game ended |
| `onGameError(data)` | Error occurred |

## Examples

For a complete game example with animations, sounds, and full game logic, see:
- [ChiaGameRPS](https://github.com/ChiaGaming/ChiaGameRPS) - Rock Paper Scissors

## License

MIT
