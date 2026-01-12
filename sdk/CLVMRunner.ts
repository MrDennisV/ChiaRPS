/**
 * CLVMRunner - Execute CLSP programs using chia-wallet-sdk
 *
 * This utility loads compiled .hex files and executes them,
 * enabling real CLSP handler and validator execution in the browser.
 */

import { ChiaSdk } from './ChiaSdk.js';
import { hexToBytes, bytesToHex } from './utils.js';

// Type alias for Program from chia-wallet-sdk
type Program = any;
type Clvm = any;

/**
 * Result from running a my_turn handler
 * Format: (handler_name move_bytes my_validator my_validator_hash
 *          their_validator their_validator_hash max_move_size mover_share their_turn_handler)
 */
export interface MyTurnResult {
    handlerName: string;
    moveBytes: Uint8Array;
    myValidator: Program;
    myValidatorHash: Uint8Array;
    theirValidator: Program | null;
    theirValidatorHash: Uint8Array | null;
    maxMoveSize: number;
    moverShare: number;
    theirTurnHandler: Program | null;
}

/**
 * Result from running a their_turn handler
 * Format: (kind readable_move evidence next_handler)
 */
export interface TheirTurnResult {
    kind: number;  // 0=MAKE_MOVE, 1=ACCEPT, 2=SLASH
    readableMove: any;
    evidence: any;
    nextHandler: Program | null;
}

/**
 * Result from running a validator
 * Format on success: (move_code next_validator_hash state max_move_size)
 * Format on SLASH: (SLASH () "error_message")
 */
export interface ValidatorResult {
    moveCode: number;  // 0=MAKE_MOVE, 1=ACCEPT, 2=SLASH
    nextValidatorHash: Uint8Array | null;
    state: any;
    maxMoveSize: number;
    errorMessage: string | null;  // Error message when moveCode is SLASH
}

/**
 * Game configuration from factory
 */
export interface GameConfig {
    amount: number;
    myTurn: boolean;
    handler: Program;
    myContribution: number;
    theirContribution: number;
    initialValidator: Program;
    initialValidatorHash: Uint8Array;
    initialState: any;
    initialMove: any;
    maxMoveSize: number;
    moverShare: number;
}

const MAX_COST = BigInt(11000000000);

/**
 * CLVMRunner - Utility class for running CLVM programs
 */
export class CLVMRunner {
    private programCache: Map<string, Program> = new Map();
    private sdk: any = null;
    private clvm: Clvm | null = null;

    /**
     * Initialize the SDK (must be called before using other methods)
     */
    async initialize(): Promise<void> {
        if (this.sdk) return;
        this.sdk = await ChiaSdk.getInstance();
        this.clvm = new this.sdk.Clvm();
    }

    /**
     * Ensure SDK is initialized
     */
    private ensureInitialized(): void {
        if (!this.clvm) {
            throw new Error('CLVMRunner not initialized. Call initialize() first.');
        }
    }

    /**
     * Load a program from hex string
     */
    loadProgram(hex: string): Program {
        this.ensureInitialized();
        const cleanHex = hex.trim();
        if (this.programCache.has(cleanHex)) {
            return this.programCache.get(cleanHex)!;
        }
        const bytes = hexToBytes(cleanHex);
        const program = this.clvm!.deserialize(bytes);
        this.programCache.set(cleanHex, program);
        return program;
    }

    /**
     * Load a program from a .hex file path (fetches the file)
     */
    async loadProgramFromFile(path: string): Promise<Program> {
        await this.initialize();
        const response = await fetch(path);
        if (!response.ok) {
            throw new Error(`Failed to load hex file: ${path}`);
        }
        const hex = await response.text();
        return this.loadProgram(hex);
    }

    /**
     * Convert JavaScript value to CLVM Program
     */
    toProgram(value: any): Program {
        this.ensureInitialized();
        return this.valueToProgram(value);
    }

    /**
     * Internal helper to convert JS value to Program
     */
    private valueToProgram(value: any): Program {
        if (value === null || value === undefined) {
            return this.clvm!.nil();
        }
        if (value instanceof Uint8Array) {
            return this.clvm!.atom(value);
        }
        if (typeof value === 'number') {
            return this.clvm!.boundCheckedNumber(value);
        }
        if (typeof value === 'bigint') {
            return this.clvm!.int(value);
        }
        if (typeof value === 'boolean') {
            return this.clvm!.bool(value);
        }
        if (typeof value === 'string') {
            return this.clvm!.string(value);
        }
        if (Array.isArray(value)) {
            const programs = value.map(v => this.valueToProgram(v));
            return this.clvm!.list(programs);
        }
        // Assume it's already a Program
        return value;
    }

    /**
     * Run the factory to get game configuration
     * Args: (i_am_initiator my_contribution their_contribution params)
     */
    runFactory(factory: Program, isInitiator: boolean, myContribution: number, theirContribution: number, params: any = null): GameConfig[] {
        this.ensureInitialized();

        const args = this.toProgram([
            isInitiator ? 1 : 0,
            myContribution,
            theirContribution,
            params
        ]);

        const output = factory.run(args, MAX_COST, false);
        const result = output.value;
        const configs: GameConfig[] = [];

        // Factory returns a list of game configurations
        let current = result;
        while (!current.isNull()) {
            const config = current.first();
            configs.push(this.parseGameConfig(config));
            current = current.rest();
        }

        return configs;
    }

    /**
     * Parse a game configuration from CLVM
     */
    private parseGameConfig(config: Program): GameConfig {
        const list = this.programToList(config);

        return {
            amount: this.toNumber(list[0]),
            myTurn: !list[1].isNull(),
            handler: list[2],
            myContribution: this.toNumber(list[3]),
            theirContribution: this.toNumber(list[4]),
            initialValidator: list[5],
            initialValidatorHash: list[6].toAtom() || new Uint8Array(),  // Raw hash bytes
            initialState: list[7].isNull() ? null : this.programToJS(list[7]),
            initialMove: list[8].isNull() ? null : this.programToJS(list[8]),
            maxMoveSize: this.toNumber(list[9]),
            moverShare: this.toNumber(list[10])
        };
    }

    /**
     * Run a my_turn handler
     * Args: (local_move amount split entropy)
     */
    runMyTurnHandler(handler: Program, localMove: Uint8Array, amount: number, split: number, entropy: Uint8Array): MyTurnResult {
        this.ensureInitialized();

        const args = this.toProgram([
            localMove,
            amount,
            split,
            entropy
        ]);

        const output = handler.run(args, MAX_COST, false);
        return this.parseMyTurnResult(output.value);
    }

    /**
     * Parse my_turn handler result
     * Format: (handler_name move_bytes my_validator my_validator_hash
     *          their_validator their_validator_hash max_move_size mover_share their_turn_handler)
     */
    private parseMyTurnResult(result: Program): MyTurnResult {
        const list = this.programToList(result);

        return {
            handlerName: this.toString(list[0]),
            moveBytes: list[1].toAtom() || new Uint8Array(),  // Raw bytes, not CLVM serialized
            myValidator: list[2],
            myValidatorHash: list[3].toAtom() || new Uint8Array(),  // Raw hash bytes
            theirValidator: list[4].isNull() ? null : list[4],
            theirValidatorHash: list[5].isNull() ? null : (list[5].toAtom() || null),
            maxMoveSize: this.toNumber(list[6]),
            moverShare: this.toNumber(list[7]),
            theirTurnHandler: list[8].isNull() ? null : list[8]
        };
    }

    /**
     * Run a their_turn handler
     * Args: (amount state move validation_program_hash split)
     */
    runTheirTurnHandler(handler: Program, amount: number, state: any, move: Uint8Array, validationProgramHash: Uint8Array, split: number): TheirTurnResult {
        this.ensureInitialized();

        const args = this.toProgram([
            amount,
            state,
            move,
            validationProgramHash,
            split
        ]);

        const output = handler.run(args, MAX_COST, false);
        return this.parseTheirTurnResult(output.value);
    }

    /**
     * Parse their_turn handler result
     * Format: (kind readable_move evidence next_handler)
     */
    private parseTheirTurnResult(result: Program): TheirTurnResult {
        const list = this.programToList(result);

        // For readable_move, get raw bytes if it's an atom, otherwise parse as JS
        let readableMove: any;
        if (list[1].isAtom() && !list[1].isNull()) {
            readableMove = list[1].toAtom();  // Raw bytes for display
        } else {
            readableMove = this.programToJS(list[1]);
        }

        return {
            kind: this.toNumber(list[0]),
            readableMove,
            evidence: list[2].isNull() ? null : this.programToJS(list[2]),
            nextHandler: list.length > 3 && !list[3].isNull() ? list[3] : null
        };
    }

    /**
     * Run a validator
     * Args: (validator_hash arglist previous_state previous_validation_program mover_puzzle solution evidence)
     */
    runValidator(
        validator: Program,
        validatorHash: Uint8Array,
        move: Uint8Array,
        maxMoveSize: number,
        amount: number,
        moverShare: number,
        previousState: any
    ): ValidatorResult {
        this.ensureInitialized();

        // Build arglist (simplified - some values are null/placeholder for off-chain testing)
        const arglist = this.toProgram([
            null,  // mover_puzzle_hash
            null,  // waiter_puzzle_hash (also used as on_chain indicator)
            null,  // timeout
            amount,
            null,  // mod_hash
            null,  // nonce
            move,
            maxMoveSize,
            null,  // validation_info_hash
            moverShare,
            null   // previous_validation_info_hash
        ]);

        const args = this.toProgram([
            validatorHash,
            arglist,
            previousState,
            validator,
            null,  // mover_puzzle
            null,  // solution
            null   // evidence
        ]);

        const output = validator.run(args, MAX_COST, false);
        return this.parseValidatorResult(output.value);
    }

    /**
     * Parse validator result
     * Format on success: (move_code next_validator_hash state max_move_size)
     * Format on SLASH: (SLASH () "error_message")
     */
    private parseValidatorResult(result: Program): ValidatorResult {
        const list = this.programToList(result);
        const moveCode = this.toNumber(list[0]);

        // SLASH format: (2 () "error_message")
        if (moveCode === 2) {
            // list[2] contains the error message as a string
            const errorMessage = list.length > 2 ? this.toString(list[2]) : 'Unknown validation error';
            return {
                moveCode,
                nextValidatorHash: null,
                state: null,
                maxMoveSize: 0,
                errorMessage
            };
        }

        // Success format: (move_code next_validator_hash state max_move_size)
        return {
            moveCode,
            nextValidatorHash: list[1].isNull() ? null : (list[1].toAtom() || null),
            state: list[2].isNull() ? null : this.programToJS(list[2]),
            maxMoveSize: list.length > 3 ? this.toNumber(list[3]) : 0,
            errorMessage: null
        };
    }

    /**
     * Convert a CLVM program to a JavaScript array
     */
    private programToList(program: Program): Program[] {
        const list: Program[] = [];
        let current = program;
        while (!current.isNull() && current.isPair()) {
            list.push(current.first());
            current = current.rest();
        }
        return list;
    }

    /**
     * Convert a CLVM program to JavaScript value
     */
    private programToJS(program: Program): any {
        if (program.isNull()) {
            return null;
        }
        if (program.isAtom()) {
            // Try to get as int, otherwise return bytes as hex
            const intVal = program.toInt();
            if (intVal !== undefined) {
                return Number(intVal);
            }
            const bytes = program.toAtom();  // Raw bytes
            return bytes ? bytesToHex(bytes) : '';
        }
        if (program.isPair()) {
            // It's a list
            const list = this.programToList(program);
            return list.map(p => this.programToJS(p));
        }
        return null;
    }

    /**
     * Convert a CLVM atom to number
     */
    private toNumber(program: Program): number {
        if (program.isNull()) return 0;
        const intVal = program.toInt();
        if (intVal !== undefined) {
            return Number(intVal);
        }
        return 0;
    }

    /**
     * Convert a CLVM atom to string
     */
    private toString(program: Program): string {
        const bytes = program.toAtom();  // Raw bytes, not CLVM serialized
        if (!bytes) return '';
        return new TextDecoder().decode(bytes);
    }

    /**
     * Get the tree hash of a program
     */
    getTreeHash(program: Program): Uint8Array {
        return program.treeHash();
    }

    /**
     * Convert CLVM Program to JavaScript value
     */
    fromProgram(program: Program): any {
        return this.programToJS(program);
    }
}

// Singleton instance
let instance: CLVMRunner | null = null;

export function getCLVMRunner(): CLVMRunner {
    if (!instance) {
        instance = new CLVMRunner();
    }
    return instance;
}

/**
 * Get an initialized CLVMRunner (async)
 */
export async function getInitializedCLVMRunner(): Promise<CLVMRunner> {
    const runner = getCLVMRunner();
    await runner.initialize();
    return runner;
}
