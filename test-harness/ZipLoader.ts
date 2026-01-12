/**
 * ZipLoader - Loads and executes .chiagame packages
 *
 * This simulates how ChiaGaming would load a cartridge:
 * 1. Fetch the .chiagame file
 * 2. Unzip and read manifest
 * 3. Import the game module
 * 4. Instantiate and mount
 */

import JSZip from 'jszip';
import type { IGame, GameConfig } from '../sdk/types.js';

export interface ChiaGameManifest {
  id: string;
  name: string;
  version: string;
  sdkVersion: string;
  entry: string;
  factory?: string;
  config?: {
    minPlayers?: number;
    maxPlayers?: number;
    turnBased?: boolean;
  };
}

export interface LoadedGame {
  manifest: ChiaGameManifest;
  GameClass: new (config: GameConfig) => IGame;
  clspFiles: Map<string, string>;
}

/**
 * Load a .chiagame file and return the game class
 */
export async function loadChiaGame(url: string): Promise<LoadedGame> {
  console.log(`[ZipLoader] Loading: ${url}`);

  // Fetch the ZIP file
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  // Read manifest
  const manifestFile = zip.file('manifest.json');
  if (!manifestFile) {
    throw new Error('manifest.json not found in .chiagame');
  }
  const manifestJson = await manifestFile.async('string');
  const manifest: ChiaGameManifest = JSON.parse(manifestJson);
  console.log(`[ZipLoader] Manifest:`, manifest);

  // Read game.js
  const gameJsFile = zip.file(manifest.entry);
  if (!gameJsFile) {
    throw new Error(`${manifest.entry} not found in .chiagame`);
  }
  const gameJsCode = await gameJsFile.async('string');

  // Create a blob URL for dynamic import
  const blob = new Blob([gameJsCode], { type: 'application/javascript' });
  const blobUrl = URL.createObjectURL(blob);

  // Dynamic import the module
  const gameModule = await import(/* @vite-ignore */ blobUrl);
  URL.revokeObjectURL(blobUrl);

  // Get the game class (default export or named export)
  const GameClass = gameModule.default || gameModule.MessageGame;
  if (!GameClass) {
    throw new Error('No game class exported from module');
  }

  // Read CLSP files
  const clspFiles = new Map<string, string>();
  const clspFolder = zip.folder('clsp');
  if (clspFolder) {
    const clspEntries = Object.keys(zip.files).filter(f => f.startsWith('clsp/') && f.endsWith('.hex'));
    for (const path of clspEntries) {
      const file = zip.file(path);
      if (file) {
        const content = await file.async('string');
        const name = path.replace('clsp/', '');
        clspFiles.set(name, content);
        console.log(`[ZipLoader] Loaded CLSP: ${name}`);
      }
    }
  }

  console.log(`[ZipLoader] Game loaded: ${manifest.name} v${manifest.version}`);

  return {
    manifest,
    GameClass,
    clspFiles
  };
}
