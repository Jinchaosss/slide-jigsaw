export interface CellRef {
    r: number;
    c: number;
}

export class SlidePuzzleModel {
    readonly gw: number;
    readonly gh: number;
    board: number[][] = [];
    won = false;

    constructor(gw: number, gh: number) {
        this.gw = gw;
        this.gh = gh;
    }

    static shuffleBoard(gw: number, gh: number, rng: () => number): number[][] {
        const N = gw * gh;
        const flat = Array.from({ length: N }, (_, i) => i);
        for (let i = N - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [flat[i], flat[j]] = [flat[j], flat[i]];
        }
        const board: number[][] = [];
        let k = 0;
        for (let r = 0; r < gh; r++) {
            board[r] = [];
            for (let c = 0; c < gw; c++) {
                board[r][c] = flat[k++];
            }
        }
        return board;
    }

    areConnected(r1: number, c1: number, r2: number, c2: number): boolean {
        const p1 = this.board[r1][c1];
        const p2 = this.board[r2][c2];
        return (
            r1 - Math.floor(p1 / this.gw) === r2 - Math.floor(p2 / this.gw) &&
            c1 - (p1 % this.gw) === c2 - (p2 % this.gw)
        );
    }

    findGroup(r: number, c: number): CellRef[] {
        const vis = new Set<string>([`${r},${c}`]);
        const grp: CellRef[] = [{ r, c }];
        const q: CellRef[] = [{ r, c }];
        while (q.length) {
            const cur = q.shift()!;
            for (const [dr, dc] of [
                [0, 1],
                [0, -1],
                [1, 0],
                [-1, 0],
            ] as const) {
                const nr = cur.r + dr;
                const nc = cur.c + dc;
                const k = `${nr},${nc}`;
                if (
                    nr >= 0 &&
                    nr < this.gh &&
                    nc >= 0 &&
                    nc < this.gw &&
                    !vis.has(k) &&
                    this.areConnected(cur.r, cur.c, nr, nc)
                ) {
                    vis.add(k);
                    grp.push({ r: nr, c: nc });
                    q.push({ r: nr, c: nc });
                }
            }
        }
        return grp;
    }

    checkWin(): boolean {
        const g = this.findGroup(0, 0);
        return g.length === this.gw * this.gh;
    }

    /** 合法则交换并返回 true */
    trySwap(group: CellRef[], dr: number, dc: number): boolean {
        const newCells = group.map((cell) => ({ r: cell.r + dr, c: cell.c + dc }));
        if (!newCells.every((cell) => cell.r >= 0 && cell.r < this.gh && cell.c >= 0 && cell.c < this.gw)) {
            return false;
        }
        const oldSet = new Set(group.map((c) => `${c.r},${c.c}`));
        const newSet = new Set(newCells.map((c) => `${c.r},${c.c}`));
        let vacated = group.filter((c) => !newSet.has(`${c.r},${c.c}`));
        let displaced = newCells.filter((c) => !oldSet.has(`${c.r},${c.c}`));
        if (vacated.length !== displaced.length) {
            return false;
        }
        const sortCells = (a: CellRef, b: CellRef) => (a.r === b.r ? a.c - b.c : a.r - b.r);
        vacated = [...vacated].sort(sortCells);
        displaced = [...displaced].sort(sortCells);

        const snap = this.board.map((row) => row.slice());
        for (let i = 0; i < group.length; i++) {
            this.board[newCells[i].r][newCells[i].c] = snap[group[i].r][group[i].c];
        }
        for (let i = 0; i < vacated.length; i++) {
            this.board[vacated[i].r][vacated[i].c] = snap[displaced[i].r][displaced[i].c];
        }
        return true;
    }
}
