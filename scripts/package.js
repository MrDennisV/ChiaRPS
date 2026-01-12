/**
 * Package script for creating .chiagame files
 *
 * Creates a ZIP file containing:
 * - game.js      (compiled game bundle)
 * - manifest.json
 * - clsp/        (smart contracts)
 * - assets/      (if any)
 */

import JSZip from 'jszip';
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'fs';
import { join, basename } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

// Configuration
const GAME_ID = 'message';
const GAME_NAME = 'Message Game';
const GAME_VERSION = '1.0.0';

// Paths
const distDir = join(rootDir, 'dist');
const clspDir = join(rootDir, 'clsp', 'games', 'message');
const outputFile = join(distDir, `${GAME_ID}.chiagame`);

// Create manifest
const manifest = {
  id: GAME_ID,
  name: GAME_NAME,
  version: GAME_VERSION,
  sdkVersion: '^1.0.0',
  author: 'ChiaGaming',

  entry: 'game.js',
  factory: 'clsp/message_include_message_factory.hex',

  config: {
    minPlayers: 2,
    maxPlayers: 2,
    turnBased: true
  }
};

async function addDirectoryToZip(zip, dirPath, zipPath) {
  if (!existsSync(dirPath)) {
    console.log(`  Skipping ${zipPath} (not found)`);
    return;
  }

  const files = readdirSync(dirPath);
  for (const file of files) {
    const filePath = join(dirPath, file);
    const stat = statSync(filePath);

    if (stat.isDirectory()) {
      await addDirectoryToZip(zip, filePath, `${zipPath}/${file}`);
    } else {
      const content = readFileSync(filePath);
      zip.file(`${zipPath}/${file}`, content);
      console.log(`  Added: ${zipPath}/${file}`);
    }
  }
}

async function createPackage() {
  console.log('Creating .chiagame package...\n');

  // Check if build exists
  const gameJsPath = join(distDir, 'game.js');
  if (!existsSync(gameJsPath)) {
    console.error('Error: dist/game.js not found. Run "npm run build:game" first.');
    process.exit(1);
  }

  const zip = new JSZip();

  // Add manifest
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  console.log('  Added: manifest.json');

  // Add game.js
  const gameJs = readFileSync(gameJsPath);
  zip.file('game.js', gameJs);
  console.log(`  Added: game.js (${(gameJs.length / 1024).toFixed(1)} KB)`);

  // Add game.css if exists
  const gameCssPath = join(distDir, 'style.css');
  if (existsSync(gameCssPath)) {
    const gameCss = readFileSync(gameCssPath);
    zip.file('styles.css', gameCss);
    console.log(`  Added: styles.css (${(gameCss.length / 1024).toFixed(1)} KB)`);
  }

  // Add CLSP files
  console.log('\nAdding CLSP files...');
  const clspZipDir = zip.folder('clsp');
  if (existsSync(clspDir)) {
    const hexFiles = readdirSync(clspDir).filter(f => f.endsWith('.hex'));
    for (const file of hexFiles) {
      const content = readFileSync(join(clspDir, file));
      clspZipDir.file(file, content);
      console.log(`  Added: clsp/${file}`);
    }
  }

  // Generate ZIP
  console.log('\nGenerating ZIP...');
  const zipContent = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 }
  });

  writeFileSync(outputFile, zipContent);

  console.log(`\n${'='.repeat(50)}`);
  console.log(`Package created: ${basename(outputFile)}`);
  console.log(`Size: ${(zipContent.length / 1024).toFixed(1)} KB`);
  console.log(`${'='.repeat(50)}\n`);
}

createPackage().catch(err => {
  console.error('Error creating package:', err);
  process.exit(1);
});
