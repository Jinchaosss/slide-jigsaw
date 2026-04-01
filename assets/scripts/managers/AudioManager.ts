type SfxName =
    | 'click'
    | 'error'
    | 'puzzle_pickup'
    | 'puzzle_snap'
    | 'puzzle_slide'
    | 'puzzle_merge'
    | 'puzzle_win';

export class AudioManager {
    private static _instance: AudioManager;
    private _audioCtx: AudioContext | null = null;

    static get instance(): AudioManager {
        if (!this._instance) {
            this._instance = new AudioManager();
        }
        return this._instance;
    }

    private _getCtx(): AudioContext | null {
        if (!this._audioCtx) {
            try {
                this._audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
            } catch (e) {
                return null;
            }
        }
        return this._audioCtx;
    }

    private _playTone(freq: number, duration: number, type: OscillatorType = 'sine', vol: number = 0.15) {
        const ctx = this._getCtx();
        if (!ctx) return;
        try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.value = freq;
            gain.gain.value = vol;
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + duration);
        } catch (e) { /* ignore */ }
    }

    private _playDelayed(tones: Array<{ delay: number; freq: number; duration: number; type: OscillatorType; vol: number }>) {
        for (const t of tones) {
            if (t.delay === 0) {
                this._playTone(t.freq, t.duration, t.type, t.vol);
            } else {
                setTimeout(() => this._playTone(t.freq, t.duration, t.type, t.vol), t.delay);
            }
        }
    }

    play(name: SfxName) {
        switch (name) {
            case 'click':
                this._playTone(800, 0.08, 'square', 0.08);
                break;
            case 'error':
                this._playTone(200, 0.2, 'sawtooth', 0.08);
                break;
            case 'puzzle_pickup':
                this._playDelayed([
                    { delay: 0,   freq: 520, duration: 0.05, type: 'triangle', vol: 0.12 },
                    { delay: 45,  freq: 780, duration: 0.07, type: 'sine', vol: 0.14 },
                ]);
                break;
            case 'puzzle_snap':
                this._playDelayed([
                    { delay: 0,  freq: 180, duration: 0.04, type: 'square', vol: 0.1 },
                    { delay: 35, freq: 420, duration: 0.08, type: 'sine', vol: 0.16 },
                    { delay: 90, freq: 640, duration: 0.06, type: 'sine', vol: 0.1 },
                ]);
                break;
            case 'puzzle_slide':
                this._playTone(340 + Math.random() * 40, 0.035, 'triangle', 0.06);
                break;
            case 'puzzle_merge':
                this._playDelayed([
                    { delay: 0,   freq: 440,  duration: 0.07, type: 'sine', vol: 0.13 },
                    { delay: 55,  freq: 554,  duration: 0.07, type: 'sine', vol: 0.15 },
                    { delay: 110, freq: 659,  duration: 0.09, type: 'sine', vol: 0.17 },
                    { delay: 175, freq: 880,  duration: 0.14, type: 'sine', vol: 0.19 },
                ]);
                break;
            case 'puzzle_win':
                this._playDelayed([
                    { delay: 0,   freq: 392, duration: 0.12, type: 'sine', vol: 0.16 },
                    { delay: 100, freq: 523, duration: 0.12, type: 'sine', vol: 0.17 },
                    { delay: 200, freq: 659, duration: 0.14, type: 'sine', vol: 0.18 },
                    { delay: 320, freq: 784, duration: 0.22, type: 'sine', vol: 0.2 },
                ]);
                break;
        }
    }
}
