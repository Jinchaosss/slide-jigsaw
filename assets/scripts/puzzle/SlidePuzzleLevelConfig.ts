import { hashString } from '../utils/StringHash';

export interface SlideLevelParams {
    gw: number;
    gh: number;
    timeSeconds: number;
    /** resources 下纹理路径（不含扩展名） */
    textureBasePath: string;
}

const RAMP = [3, 3, 3, 4, 4, 5, 5, 6, 6, 7];
const WAVE = [4, 5, 4, 6, 5, 4, 5, 6, 7, 5, 6];

function gridSizeFromIndex(i: number): number {
    return i < RAMP.length ? RAMP[i] : WAVE[(i - RAMP.length) % WAVE.length];
}

function timeForSize(s: number): number {
    if (s <= 3) return 60;
    if (s <= 4) return 120;
    if (s <= 5) return 150;
    if (s <= 6) return 180;
    return 240;
}

/** Walking Dead 拼图素材：resources/textures/walking_dead_puzzle/1.jpg … 99.jpg */
export const SLIDE_PUZZLE_IMAGE_COUNT = 99;

/** 指定日期使用猫咪图片（最新 5 天） */
const DATE_TEXTURE_OVERRIDE: Record<string, string> = {
    '2026-03-24': 'textures/walking_dead_puzzle/cats_gpt_high',
    '2026-03-23': 'textures/walking_dead_puzzle/cats_gpt_medium',
    '2026-03-22': 'textures/walking_dead_puzzle/cats_gpt_low',
    '2026-03-21': 'textures/walking_dead_puzzle/cats_doubao_5',
    '2026-03-20': 'textures/walking_dead_puzzle/cats_doubao_5_lite',
};

/** 与日期绑定的关卡参数 */
export function getSlideLevelParamsForDate(dateKey: string): SlideLevelParams {
    const idx = hashString(`slidegrid|${dateKey}`) % 99;
    const n = gridSizeFromIndex(idx);
    const textureBasePath = DATE_TEXTURE_OVERRIDE[dateKey]
        ?? `textures/walking_dead_puzzle/${(hashString(`slidetex|${dateKey}`) % SLIDE_PUZZLE_IMAGE_COUNT) + 1}`;
    return {
        gw: n,
        gh: n,
        timeSeconds: timeForSize(n),
        textureBasePath,
    };
}
