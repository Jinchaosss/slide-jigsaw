/** 题目日：统一使用东八区（Asia/Shanghai）日历日 YYYY-MM-DD */

const SHANGHAI_TZ = 'Asia/Shanghai';

let _mockTodayKey: string | null = null;

export class PuzzleDayUtil {
    /** 调试用：设为 null 取消 mock */
    static setMockTodayKey(key: string | null) {
        _mockTodayKey = key;
    }

    static getMockTodayKey(): string | null {
        return _mockTodayKey;
    }

    static formatDateKeyInShanghai(d: Date): string {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: SHANGHAI_TZ,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(d);
        const y = parts.find((p) => p.type === 'year')?.value ?? '1970';
        const m = parts.find((p) => p.type === 'month')?.value ?? '01';
        const day = parts.find((p) => p.type === 'day')?.value ?? '01';
        return `${y}-${m}-${day}`;
    }

    static getTodayKey(now: Date = new Date()): string {
        if (_mockTodayKey) return _mockTodayKey;
        return PuzzleDayUtil.formatDateKeyInShanghai(now);
    }

    static isTodayKey(playDateKey: string, now: Date = new Date()): boolean {
        return playDateKey === PuzzleDayUtil.getTodayKey(now);
    }

    /**
     * 公历日期加减（与东八区显示的 YYYY-MM-DD 一致）。
     */
    static addDaysToKey(dateKey: string, deltaDays: number): string {
        let y: number;
        let m: number;
        let d: number;
        [y, m, d] = dateKey.split('-').map(Number);
        d += deltaDays;
        const dim = (yy: number, mm: number) => new Date(yy, mm, 0).getDate();
        while (d > dim(y, m)) {
            d -= dim(y, m);
            m++;
            if (m > 12) {
                m = 1;
                y++;
            }
        }
        while (d < 1) {
            m--;
            if (m < 1) {
                m = 12;
                y--;
            }
            d += dim(y, m);
        }
        const ms = m.toString().padStart(2, '0');
        const ds = d.toString().padStart(2, '0');
        return `${y}-${ms}-${ds}`;
    }
}
