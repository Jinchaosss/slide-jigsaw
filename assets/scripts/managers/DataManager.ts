import { sys } from 'cc';
import { SLIDE_PUZZLE_DAILY_REWARD_COINS } from '../data/PuzzleRewards';

const SAVE_KEY = 'slide_jigsaw_save';

interface SaveData {
    coins: number;
    slidePuzzleRewardClaimedDate: string;
}

export class DataManager {
    private static _instance: DataManager;
    private _data: SaveData = { coins: 0, slidePuzzleRewardClaimedDate: '' };

    static get instance(): DataManager {
        if (!this._instance) {
            this._instance = new DataManager();
            this._instance._load();
        }
        return this._instance;
    }

    private _load() {
        try {
            const raw = sys.localStorage.getItem(SAVE_KEY);
            if (raw) {
                this._data = JSON.parse(raw);
            }
        } catch (e) {
            console.warn('[DataManager] load failed', e);
        }
    }

    private save() {
        try {
            sys.localStorage.setItem(SAVE_KEY, JSON.stringify(this._data));
        } catch (e) {
            console.warn('[DataManager] save failed', e);
        }
    }

    get coins(): number {
        return this._data.coins;
    }

    tryGrantSlideDailyReward(playDateKey: string, todayKey: string, amount: number = SLIDE_PUZZLE_DAILY_REWARD_COINS): number {
        if (playDateKey !== todayKey) return 0;
        if (this._data.slidePuzzleRewardClaimedDate === todayKey) return 0;
        this._data.slidePuzzleRewardClaimedDate = todayKey;
        this._data.coins += amount;
        this.save();
        return amount;
    }
}
