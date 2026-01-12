/**
 * Utility functions for game development
 */

/**
 * Convert a hex string to Uint8Array
 */
export function hexToBytes(hex: string): Uint8Array {
    const cleanHex = hex.startsWith('0x') ? hex.slice(2) : hex;
    const bytes = new Uint8Array(cleanHex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
        bytes[i] = parseInt(cleanHex.substr(i * 2, 2), 16);
    }
    return bytes;
}

/**
 * Convert Uint8Array to hex string
 */
export function bytesToHex(bytes: Uint8Array): string {
    return Array.from(bytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

/**
 * Convert a number to hex string with specified byte length
 */
export function numberToHex(num: number, byteLength: number = 1): string {
    return num.toString(16).padStart(byteLength * 2, '0');
}

/**
 * Parse a hex string to number
 */
export function hexToNumber(hex: string): number {
    const cleanHex = hex.startsWith('0x') ? hex.slice(2) : hex;
    return parseInt(cleanHex, 16);
}

/**
 * Generate a random hex string of specified byte length
 */
export function randomHex(byteLength: number): string {
    const bytes = new Uint8Array(byteLength);
    crypto.getRandomValues(bytes);
    return bytesToHex(bytes);
}

/**
 * Sleep for specified milliseconds
 */
export function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Format mojos to XCH string
 */
export function formatAmount(mojos: number): string {
    const xch = mojos / 1_000_000_000_000;
    return xch.toFixed(12).replace(/\.?0+$/, '') + ' XCH';
}

/**
 * Parse XCH string to mojos
 */
export function parseAmount(xch: string): number {
    const value = parseFloat(xch.replace(/[^\d.]/g, ''));
    return Math.round(value * 1_000_000_000_000);
}

/**
 * Convert a string to hex
 */
export function stringToHex(str: string): string {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(str);
    return bytesToHex(bytes);
}

/**
 * Convert hex to string
 */
export function hexToString(hex: string): string {
    const bytes = hexToBytes(hex);
    const decoder = new TextDecoder();
    return decoder.decode(bytes);
}
