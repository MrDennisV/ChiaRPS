/**
 * ChiaSdk - Wrapper for Chia Wallet SDK WASM module
 *
 * Usage:
 *   const sdk = await ChiaSdk.getInstance();
 *   const clvm = new sdk.Clvm();
 *   const program = clvm.deserialize(bytes);
 *   const result = program.run(solution, maxCost, false);
 */

// @ts-ignore - WASM module has declaration file at index.d.ts
import chiaWalletInit, * as chiaWallet from './libs/chia-wallet-sdk/chia_wallet_sdk_wasm.js';

let wasmInitialized = false;
let initPromise: Promise<void> | null = null;

async function initializeWasm(): Promise<void> {
    if (wasmInitialized) return;

    if (!initPromise) {
        initPromise = (async () => {
            await chiaWalletInit();
            wasmInitialized = true;
            console.log('[ChiaSdk] WASM initialized');
        })();
    }

    await initPromise;
}

// Start initialization immediately
initializeWasm();

export class ChiaSdk {
    private static instance: typeof chiaWallet | null = null;

    /**
     * Get the Chia Wallet SDK instance
     * Ensures WASM is initialized before returning
     */
    public static async getInstance(): Promise<typeof chiaWallet> {
        await initializeWasm();

        if (!ChiaSdk.instance) {
            ChiaSdk.instance = chiaWallet;
        }

        return ChiaSdk.instance;
    }

    /**
     * Synchronous getter - only use if you're sure WASM is already initialized
     */
    public static getInstanceSync(): typeof chiaWallet {
        if (!wasmInitialized) {
            throw new Error('ChiaSdk WASM not initialized. Use getInstance() instead.');
        }

        if (!ChiaSdk.instance) {
            ChiaSdk.instance = chiaWallet;
        }

        return ChiaSdk.instance;
    }

    /**
     * Check if WASM is initialized
     */
    public static isInitialized(): boolean {
        return wasmInitialized;
    }
}

export default ChiaSdk;
