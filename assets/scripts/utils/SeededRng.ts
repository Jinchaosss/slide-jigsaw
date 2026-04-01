import { hashString } from './StringHash';

/** 将任意字符串种子变为可复现的 [0,1) 均匀 PRNG */
export function createSeededRng(seedStr: string): () => number {
    let state = hashString(seedStr) >>> 0;
    return () => {
        state = (Math.imul(1664525, state) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}
