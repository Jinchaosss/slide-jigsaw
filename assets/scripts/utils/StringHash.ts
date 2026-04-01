/** 确定性字符串哈希（32-bit unsigned） */
export function hashString(s: string): number {
    let h = 5381 >>> 0;
    for (let i = 0; i < s.length; i++) {
        h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
    }
    return h >>> 0;
}
