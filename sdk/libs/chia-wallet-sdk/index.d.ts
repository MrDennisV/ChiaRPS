/**
 * Type declarations for chia-wallet-sdk WASM module
 */

export interface Program {
    clone(): Program;
    serialize(): Uint8Array;
    serializeWithBackrefs(): Uint8Array;
    run(solution: Program, maxCost: bigint, mempoolMode: boolean): Output;
    curry(args: any): Program;
    uncurry(): CurriedProgram | undefined;
    treeHash(): Uint8Array;
    isAtom(): boolean;
    isPair(): boolean;
    isNull(): boolean;
    length(): number;
    first(): Program;
    rest(): Program;
    toInt(): bigint | undefined;
    toBoundCheckedNumber(): number | undefined;
    toAtom(): Uint8Array | undefined;  
    unparse(): string;
}

export interface Output {
    value: Program;
    cost: bigint;
}

export interface CurriedProgram {
    program: Program;
    args: Program[];
}

export interface Clvm {
    deserialize(value: Uint8Array): Program;
    deserializeWithBackrefs(value: Uint8Array): Program;
    parse(source: string): Program;
    nil(): Program;
    int(value: bigint): Program;
    boundCheckedNumber(value: number): Program;
    string(value: string): Program;
    bool(value: boolean): Program;
    atom(value: Uint8Array): Program;
    list(programs: Program[]): Program;
    pair(first: Program, rest: Program): Program;
}

export interface ClvmConstructor {
    new(): Clvm;
}

export const Clvm: ClvmConstructor;

export default function init(): Promise<void>;
