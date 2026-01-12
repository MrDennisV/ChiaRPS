/**
 * Package Script - Creates .chiagame cartridge file
 *
 * Run with: node scripts/package.js
 * (After building: npm run build:game)
 */

import JSZip from 'jszip';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

async function packageCartridge() {
    console.log('📦 Packaging cartridge...\n');

    // Read manifest
    const manifestPath = path.join(rootDir, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
        console.error('❌ manifest.json not found');
        process.exit(1);
    }

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    console.log(`Game: ${manifest.name} (${manifest.id})`);
    console.log(`Version: ${manifest.version}`);
    console.log('');

    const zip = new JSZip();

    // Add manifest
    zip.file('manifest.json', fs.readFileSync(manifestPath));
    console.log('✓ manifest.json');

    // Add bundled game.js
    const gameJsPath = path.join(rootDir, 'dist/bundle/game.js');
    if (fs.existsSync(gameJsPath)) {
        zip.file('game.js', fs.readFileSync(gameJsPath));
        console.log('✓ game.js');
    } else {
        console.error('❌ dist/bundle/game.js not found. Run npm run build:game first.');
        process.exit(1);
    }

    // Add template.html
    const templatePath = path.join(rootDir, 'src/template.html');
    if (fs.existsSync(templatePath)) {
        zip.file('template.html', fs.readFileSync(templatePath));
        console.log('✓ template.html');
    }

    // Add styles.css
    const stylesPath = path.join(rootDir, 'src/styles.css');
    if (fs.existsSync(stylesPath)) {
        zip.file('styles.css', fs.readFileSync(stylesPath));
        console.log('✓ styles.css');
    }

    // Add CLSP files
    const clspDir = path.join(rootDir, 'clsp');
    if (fs.existsSync(clspDir)) {
        addDirectory(zip, clspDir, 'clsp');
        console.log('✓ clsp/');
    }

    // Add assets
    const assetsDir = path.join(rootDir, 'assets');
    if (fs.existsSync(assetsDir)) {
        addDirectory(zip, assetsDir, 'assets');
        console.log('✓ assets/');
    }

    // Generate the .chiagame file
    const outputPath = path.join(rootDir, `${manifest.id}.chiagame`);
    const content = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 9 }
    });

    fs.writeFileSync(outputPath, content);

    const sizeKB = (content.length / 1024).toFixed(2);
    console.log('');
    console.log(`✅ Created: ${manifest.id}.chiagame (${sizeKB} KB)`);
}

function addDirectory(zip: JSZip, dirPath: string, zipPath: string): void {
    const files = fs.readdirSync(dirPath);

    for (const file of files) {
        const fullPath = path.join(dirPath, file);
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
            addDirectory(zip, fullPath, `${zipPath}/${file}`);
        } else {
            zip.file(`${zipPath}/${file}`, fs.readFileSync(fullPath));
        }
    }
}

packageCartridge().catch(console.error);
