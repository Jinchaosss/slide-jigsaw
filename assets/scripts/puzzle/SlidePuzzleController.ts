import {
    _decorator,
    BlockInputEvents,
    Color,
    Component,
    EventTouch,
    Graphics,
    Label,
    Node,
    Rect,
    Size,
    Sprite,
    SpriteFrame,
    Texture2D,
    Tween,
    UITransform,
    UIOpacity,
    Vec3,
    Widget,
    resources,
    tween,
} from 'cc';
import { AudioManager } from '../managers/AudioManager';
import { DataManager } from '../managers/DataManager';
import { SLIDE_PUZZLE_DAILY_REWARD_COINS } from '../data/PuzzleRewards';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../data/GameConfig';
import { PuzzleDayUtil } from '../utils/PuzzleDayUtil';
import { createSeededRng } from '../utils/SeededRng';
import { getSlideLevelParamsForDate } from './SlidePuzzleLevelConfig';
import { CellRef, SlidePuzzleModel } from './SlidePuzzleModel';
import { Toast } from '../ui/Toast';
import { setUILayer } from '../utils/UIHelper';
const { ccclass } = _decorator;

const TILE_AR = 3 / 4;
const ANIM_MS = 220;
const TOP_PAD = 100;
const BOTTOM_PAD = 160;
const DRAG_SCALE = 1.07;
const DRAG_LIFT_Z = 28;

const SEP_WIDTH = 4;
const SEP_COLOR = new Color(0, 0, 0, 220);
const PREVIEW_OPACITY = 60;
const DISPLACE_TINT = new Color(255, 170, 60, 50);

const SPARK_COLORS = [
    new Color(254, 202, 87, 255),
    new Color(255, 175, 50, 255),
    new Color(255, 255, 200, 255),
    new Color(255, 220, 130, 255),
];
const CONFETTI_COLORS = [
    new Color(255, 107, 107, 255),
    new Color(78, 205, 196, 255),
    new Color(254, 202, 87, 255),
    new Color(130, 204, 221, 255),
    new Color(255, 190, 118, 255),
    new Color(200, 130, 255, 255),
];

@ccclass('SlidePuzzleController')
export class SlidePuzzleController extends Component {
    private _playDateKey = '';
    private _todayKey = '';
    private _level!: ReturnType<typeof getSlideLevelParamsForDate>;
    private _model: SlidePuzzleModel | null = null;
    private _texture: Texture2D | null = null;
    private _cw = 0;
    private _ch = 0;
    private _boardRoot: Node | null = null;
    private _byPid = new Map<number, Node>();
    private _timerLabel: Label | null = null;
    private _subtitle: Label | null = null;
    private _timerRemaining = 0;
    private _timerActive = false;
    private _drag: {
        group: CellRef[];
        fromR: number;
        fromC: number;
        ox: number;
        oy: number;
        startX: number;
        startY: number;
    } | null = null;
    private _hover: { dr: number; dc: number } | null = null;
    private _animating = false;
    private _ended = false;
    private _overlay: Node | null = null;
    private _dragRoot: Node | null = null;
    private _dragAnchor = new Vec3();
    private _lastHoverOk: boolean | null = null;

    private _sepNode: Node | null = null;
    private _previewRoot: Node | null = null;
    private _displaceNodes: Node[] = [];
    private _progressNode: Node | null = null;
    private _progressG: Graphics | null = null;
    private _moveCount = 0;
    private _moveLabel: Label | null = null;
    private _entryDone = false;

    /* ======== static entry ======== */

    static openOnParent(parent: Node, playDateKey: string): void {
        const root = new Node('SlidePuzzle');
        const t = root.addComponent(UITransform);
        t.setContentSize(new Size(DESIGN_WIDTH, DESIGN_HEIGHT));
        const w = root.addComponent(Widget);
        w.isAlignTop = w.isAlignBottom = w.isAlignLeft = w.isAlignRight = true;
        w.top = w.bottom = w.left = w.right = 0;
        root.addComponent(BlockInputEvents);
        root.addComponent(UIOpacity).opacity = 255;
        const comp = root.addComponent(SlidePuzzleController);
        comp._playDateKey = playDateKey;
        parent.addChild(root);
        comp._init();
    }

    private _close() {
        this.node.destroy();
    }

    /* ======== init ======== */

    private _init() {
        this._todayKey = PuzzleDayUtil.getTodayKey();
        this._level = getSlideLevelParamsForDate(this._playDateKey);
        const rng = createSeededRng(`${this._playDateKey}|slide`);
        const gw = this._level.gw;
        const gh = this._level.gh;
        const board = SlidePuzzleModel.shuffleBoard(gw, gh, rng);
        this._model = new SlidePuzzleModel(gw, gh);
        this._model.board = board;
        this._timerRemaining = this._level.timeSeconds * 1000;
        this._timerActive = false;

        this._layoutScreen();
        this._loadTexture();
        this._playEntryAnimation();
    }

    /* ======== layout ======== */

    private _layoutScreen() {
        const bg = this.node.addComponent(Graphics);
        bg.fillColor = new Color(15, 14, 23, 255);
        bg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
        bg.fill();

        const closeBtn = new Node('CloseBtn');
        closeBtn.addComponent(UITransform).setContentSize(new Size(80, 48));
        const cw = closeBtn.addComponent(Widget);
        cw.isAlignTop = true;
        cw.isAlignLeft = true;
        cw.top = 52;
        cw.left = 16;
        const clNode = new Node('X');
        clNode.addComponent(UITransform).setContentSize(new Size(80, 48));
        const cl = clNode.addComponent(Label);
        cl.string = '✕';
        cl.fontSize = 36;
        cl.color = Color.WHITE;
        closeBtn.addChild(clNode);
        closeBtn.on(Node.EventType.TOUCH_END, () => this._close(), this);
        this.node.addChild(closeBtn);

        const title = new Node('Title');
        title.addComponent(UITransform).setContentSize(new Size(400, 40));
        const tw = title.addComponent(Widget);
        tw.isAlignTop = true;
        tw.top = 56;
        const tl = title.addComponent(Label);
        const isToday = PuzzleDayUtil.isTodayKey(this._playDateKey);
        tl.string = isToday ? '每日谜题 · 今日' : `每日谜题 · ${this._playDateKey}`;
        tl.fontSize = 22;
        tl.color = new Color(254, 202, 87, 255);
        this.node.addChild(title);

        this._subtitle = new Node('Sub').addComponent(Label);
        this._subtitle.node.addComponent(UITransform).setContentSize(new Size(500, 28));
        const sw = this._subtitle.addComponent(Widget);
        sw.isAlignTop = true;
        sw.top = 88;
        this._subtitle.fontSize = 16;
        this._subtitle.color = new Color(200, 200, 200, 255);
        this._subtitle.string = `${this._level.gw}×${this._level.gh} · 计时 ${this._level.timeSeconds}s`;
        this.node.addChild(this._subtitle.node);

        this._timerLabel = new Node('Timer').addComponent(Label);
        this._timerLabel.node.addComponent(UITransform).setContentSize(new Size(200, 36));
        const tiw = this._timerLabel.addComponent(Widget);
        tiw.isAlignTop = true;
        tiw.top = 112;
        this._timerLabel.fontSize = 24;
        this._timerLabel.color = new Color(254, 202, 87, 255);
        this.node.addChild(this._timerLabel.node);
        this._updateTimerLabel();

        this._boardRoot = new Node('Board');
        const availH = DESIGN_HEIGHT - TOP_PAD - BOTTOM_PAD;
        const padX = Math.min(DESIGN_WIDTH, DESIGN_HEIGHT) * 0.04 + 8;
        const maxCh = Math.min((DESIGN_WIDTH - padX * 2) / (this._level.gw * TILE_AR), availH / this._level.gh);
        this._ch = Math.floor(maxCh);
        this._cw = Math.floor(this._ch * TILE_AR);
        const bw = this._level.gw * this._cw;
        const bh = this._level.gh * this._ch;
        this._boardRoot.addComponent(UITransform).setContentSize(new Size(bw, bh));
        this._boardRoot.setPosition(new Vec3(0, -40, 0));
        this.node.addChild(this._boardRoot);

        this._boardRoot.on(Node.EventType.TOUCH_START, this._onTouchStart, this);
        this._boardRoot.on(Node.EventType.TOUCH_MOVE, this._onTouchMove, this);
        this._boardRoot.on(Node.EventType.TOUCH_END, this._onTouchEnd, this);
        this._boardRoot.on(Node.EventType.TOUCH_CANCEL, this._onTouchEnd, this);

        this._drawBoardFrame(bw, bh);
        this._buildPieceNodes();

        this._sepNode = new Node('Separators');
        this._sepNode.addComponent(UITransform).setContentSize(new Size(bw, bh));
        this._sepNode.addComponent(Graphics);
        this._boardRoot.addChild(this._sepNode);
        setUILayer(this._sepNode);

        this._sortPiecesByBoardDepth();

        this._buildProgressBar(bw);
        this._buildMoveCounter();

        setUILayer(this.node);
    }

    private _drawBoardFrame(bw: number, bh: number) {
        const g = this._boardRoot!.addComponent(Graphics);
        g.lineWidth = 1.5;
        g.strokeColor = new Color(254, 202, 87, 100);
        g.fillColor = new Color(8, 8, 14, 255);
        g.roundRect(-bw / 2 - 3, -bh / 2 - 3, bw + 6, bh + 6, 12);
        g.fill();
        g.roundRect(-bw / 2 - 3, -bh / 2 - 3, bw + 6, bh + 6, 12);
        g.stroke();
    }

    private _buildProgressBar(bw: number) {
        const barW = bw * 0.85;
        const barH = 5;
        const boardPos = this._boardRoot!.position;
        const bh = this._level.gh * this._ch;

        this._progressNode = new Node('ProgressBar');
        this._progressNode.addComponent(UITransform).setContentSize(new Size(barW, barH));
        this._progressG = this._progressNode.addComponent(Graphics);
        this._progressNode.setPosition(boardPos.x, boardPos.y + bh / 2 + 16, 0);
        this.node.addChild(this._progressNode);
        setUILayer(this._progressNode);
        this._updateProgressBar();
    }

    private _buildMoveCounter() {
        this._moveLabel = new Node('Moves').addComponent(Label);
        this._moveLabel.node.addComponent(UITransform).setContentSize(new Size(200, 28));
        const mw = this._moveLabel.addComponent(Widget);
        mw.isAlignBottom = true;
        mw.isAlignRight = true;
        mw.bottom = BOTTOM_PAD - 60;
        mw.right = 30;
        this._moveLabel.fontSize = 16;
        this._moveLabel.color = new Color(180, 180, 180, 255);
        this._moveLabel.horizontalAlign = Label.HorizontalAlign.RIGHT;
        this._moveLabel.string = '步数: 0';
        this.node.addChild(this._moveLabel.node);
        setUILayer(this._moveLabel.node);
    }

    /* ======== texture ======== */

    private _loadTexture() {
        const base = this._level.textureBasePath;
        const apply = (tex: Texture2D) => {
            this._texture = tex;
            this._refreshAllPieceFrames();
            if (this._entryDone) this._drawSeparators();
        };
        resources.load(`${base}/texture`, Texture2D, (err, tex) => {
            if (!err && tex) { apply(tex); return; }
            resources.load(base, Texture2D, (err2, tex2) => {
                if (!err2 && tex2) apply(tex2);
                else {
                    console.warn('[SlidePuzzle] texture load failed', base, err2);
                    this._refreshAllPieceFrames();
                }
            });
        });
    }

    /* ======== cell math ======== */

    private _cellCenter(r: number, c: number): Vec3 {
        const bw = this._level.gw * this._cw;
        const bh = this._level.gh * this._ch;
        const x = (c + 0.5) * this._cw - bw / 2;
        const y = bh / 2 - (r + 0.5) * this._ch;
        return new Vec3(x, y, 0);
    }

    private _cellAtLocal(x: number, y: number): { r: number; c: number } | null {
        const bw = this._level.gw * this._cw;
        const bh = this._level.gh * this._ch;
        const lx = x + bw / 2;
        const ly = bh / 2 - y;
        const c = Math.floor(lx / this._cw);
        const r = Math.floor(ly / this._ch);
        if (r >= 0 && r < this._level.gh && c >= 0 && c < this._level.gw) return { r, c };
        return null;
    }

    /* ======== sprite frames ======== */

    private _makeSpriteFrameForPid(pid: number): SpriteFrame | null {
        if (!this._texture) return null;
        const tex = this._texture;
        const gw = this._level.gw;
        const gh = this._level.gh;
        const px = pid % gw;
        const py = Math.floor(pid / gw);
        const tw = tex.width;
        const th = tex.height;
        const cellW = tw / gw;
        const cellH = th / gh;
        const yTop = py * cellH;
        const sf = new SpriteFrame();
        sf.texture = tex;
        sf.rect = new Rect(px * cellW, yTop, cellW, cellH);
        return sf;
    }

    /* ======== piece nodes ======== */

    private _buildPieceNodes() {
        if (!this._model || !this._boardRoot) return;
        this._byPid.clear();
        for (let r = 0; r < this._level.gh; r++) {
            for (let c = 0; c < this._level.gw; c++) {
                const pid = this._model.board[r][c];
                const n = new Node(`p${pid}`);
                n.addComponent(UITransform).setContentSize(new Size(this._cw, this._ch));

                const draw = new Node('Draw');
                draw.addComponent(UITransform).setContentSize(new Size(this._cw, this._ch));
                n.addChild(draw);
                const sf = this._makeSpriteFrameForPid(pid);
                if (sf) {
                    const sp = draw.addComponent(Sprite);
                    sp.sizeMode = Sprite.SizeMode.CUSTOM;
                    sp.spriteFrame = sf;
                } else {
                    this._fallbackTint(draw, pid);
                }

                n.setPosition(this._cellCenter(r, c));
                n.addComponent(UIOpacity).opacity = 255;
                this._boardRoot.addChild(n);
                this._byPid.set(pid, n);
            }
        }
    }

    private _pieceDrawRoot(pieceNode: Node): Node {
        return pieceNode.getChildByName('Draw') ?? pieceNode;
    }

    private _fallbackTint(node: Node, pid: number) {
        const g = node.addComponent(Graphics);
        g.fillColor = new Color(
            40 + (pid * 53) % 200,
            60 + (pid * 97) % 150,
            90 + (pid * 31) % 120,
            255
        );
        g.rect(-this._cw / 2, -this._ch / 2, this._cw, this._ch);
        g.fill();
    }

    private _refreshAllPieceFrames() {
        if (!this._model) return;
        for (let r = 0; r < this._level.gh; r++) {
            for (let c = 0; c < this._level.gw; c++) {
                const pid = this._model.board[r][c];
                const n = this._byPid.get(pid);
                if (!n) continue;
                const sf = this._makeSpriteFrameForPid(pid);
                if (!sf) continue;
                const oldDraw = this._pieceDrawRoot(n);
                const sp = oldDraw.getComponent(Sprite);
                if (sp) {
                    sp.spriteFrame = sf;
                } else {
                    oldDraw.destroy();
                    const newDraw = new Node('Draw');
                    newDraw.addComponent(UITransform).setContentSize(new Size(this._cw, this._ch));
                    const sNew = newDraw.addComponent(Sprite);
                    sNew.sizeMode = Sprite.SizeMode.CUSTOM;
                    sNew.spriteFrame = sf;
                    n.addChild(newDraw);
                    setUILayer(newDraw);
                }
            }
        }
    }

    /* ======== separators ======== */

    private _drawSeparators() {
        if (!this._sepNode || !this._model) return;
        const g = this._sepNode.getComponent(Graphics)!;
        g.clear();
        const bw = this._level.gw * this._cw;
        const bh = this._level.gh * this._ch;
        g.lineWidth = SEP_WIDTH;
        g.strokeColor = SEP_COLOR;

        for (let r = 0; r < this._level.gh; r++) {
            for (let c = 0; c < this._level.gw - 1; c++) {
                if (!this._model.areConnected(r, c, r, c + 1)) {
                    const x = (c + 1) * this._cw - bw / 2;
                    const y1 = bh / 2 - r * this._ch;
                    const y2 = bh / 2 - (r + 1) * this._ch;
                    g.moveTo(x, y1);
                    g.lineTo(x, y2);
                }
            }
        }
        for (let r = 0; r < this._level.gh - 1; r++) {
            for (let c = 0; c < this._level.gw; c++) {
                if (!this._model.areConnected(r, c, r + 1, c)) {
                    const x1 = c * this._cw - bw / 2;
                    const x2 = (c + 1) * this._cw - bw / 2;
                    const y = bh / 2 - (r + 1) * this._ch;
                    g.moveTo(x1, y);
                    g.lineTo(x2, y);
                }
            }
        }
        g.stroke();
        this._sepNode.setSiblingIndex(this._boardRoot!.children.length - 1);
    }

    /* ======== progress bar ======== */

    private _updateProgressBar() {
        if (!this._progressG || !this._model) return;
        const g = this._progressG;
        g.clear();
        const m = this._model;
        let connected = 0;
        let total = 0;
        for (let r = 0; r < m.gh; r++) {
            for (let c = 0; c < m.gw - 1; c++) {
                total++;
                if (m.areConnected(r, c, r, c + 1)) connected++;
            }
        }
        for (let r = 0; r < m.gh - 1; r++) {
            for (let c = 0; c < m.gw; c++) {
                total++;
                if (m.areConnected(r, c, r + 1, c)) connected++;
            }
        }
        const progress = total > 0 ? connected / total : 0;
        const barW = this._level.gw * this._cw * 0.85;
        const barH = 5;

        g.fillColor = new Color(40, 40, 55, 200);
        g.roundRect(-barW / 2, -barH / 2, barW, barH, 2.5);
        g.fill();

        if (progress > 0) {
            g.fillColor = new Color(254, 202, 87, 210);
            g.roundRect(-barW / 2, -barH / 2, barW * progress, barH, 2.5);
            g.fill();
        }
    }

    /* ======== board depth sort ======== */

    private _sortPiecesByBoardDepth() {
        const parent = this._boardRoot;
        if (!this._model || !parent) return;
        for (let r = 0; r < this._level.gh; r++) {
            for (let c = 0; c < this._level.gw; c++) {
                const pid = this._model.board[r][c];
                const n = this._byPid.get(pid);
                if (n && n.parent === parent) n.setSiblingIndex(parent.children.length - 1);
            }
        }
        if (this._sepNode && this._sepNode.parent === parent) {
            this._sepNode.setSiblingIndex(parent.children.length - 1);
        }
    }

    private _layoutPiecesFromBoard(animate: boolean) {
        if (!this._model) return;
        const m = this._model;
        for (let r = 0; r < m.gh; r++) {
            for (let c = 0; c < m.gw; c++) {
                const pid = m.board[r][c];
                const n = this._byPid.get(pid);
                if (!n) continue;
                const target = this._cellCenter(r, c);
                Tween.stopAllByTarget(n);
                if (animate) {
                    tween(n)
                        .to(ANIM_MS / 1000, { position: target }, { easing: 'backOut' })
                        .start();
                } else {
                    n.setPosition(target);
                }
            }
        }
    }

    /* ======== entry animation ======== */

    private _playEntryAnimation() {
        if (!this._model || !this._boardRoot) return;
        this._animating = true;
        const m = this._model;
        let maxDelay = 0;

        if (this._sepNode) {
            const sop = this._sepNode.getComponent(UIOpacity) || this._sepNode.addComponent(UIOpacity);
            sop.opacity = 0;
        }

        for (let r = 0; r < m.gh; r++) {
            for (let c = 0; c < m.gw; c++) {
                const pid = m.board[r][c];
                const n = this._byPid.get(pid);
                if (!n) continue;
                const target = n.position.clone();
                const delay = (r + c) * 0.035;
                maxDelay = Math.max(maxDelay, delay);
                n.setPosition(target.x, target.y - 180, 0);
                n.setScale(0.6, 0.6, 1);
                const op = n.getComponent(UIOpacity)!;
                op.opacity = 0;
                tween(n)
                    .delay(delay)
                    .to(0.28, { position: target, scale: Vec3.ONE }, { easing: 'backOut' })
                    .start();
                tween(op).delay(delay).to(0.15, { opacity: 255 }).start();
            }
        }

        this.scheduleOnce(() => {
            this._animating = false;
            this._entryDone = true;
            this._timerActive = true;
            this._drawSeparators();
            if (this._sepNode) {
                const sop = this._sepNode.getComponent(UIOpacity) || this._sepNode.addComponent(UIOpacity);
                tween(sop).to(0.2, { opacity: 255 }).start();
            }
        }, maxDelay + 0.32);
    }

    /* ======== drag system ======== */

    private _groupBoundsOnBoard(group: CellRef[]): { cx: number; cy: number; bw: number; bh: number } {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const cell of group) {
            const p = this._cellCenter(cell.r, cell.c);
            minX = Math.min(minX, p.x - this._cw / 2);
            maxX = Math.max(maxX, p.x + this._cw / 2);
            minY = Math.min(minY, p.y - this._ch / 2);
            maxY = Math.max(maxY, p.y + this._ch / 2);
        }
        return { cx: (minX + maxX) * 0.5, cy: (minY + maxY) * 0.5, bw: maxX - minX, bh: maxY - minY };
    }

    private _applyDragLift(group: CellRef[]) {
        if (!this._model || !this._boardRoot) return;
        const b = this._groupBoundsOnBoard(group);
        this._dragAnchor.set(b.cx, b.cy, DRAG_LIFT_Z);

        if (this._sepNode) {
            const sop = this._sepNode.getComponent(UIOpacity) || this._sepNode.addComponent(UIOpacity);
            sop.opacity = 60;
        }

        const dragRoot = new Node('DragGroup');
        dragRoot.addComponent(UITransform).setContentSize(new Size(1, 1));
        dragRoot.setPosition(b.cx, b.cy, DRAG_LIFT_Z);
        this._boardRoot.addChild(dragRoot);
        dragRoot.setSiblingIndex(this._boardRoot.children.length - 1);

        const glow = new Node('DragGlow');
        glow.addComponent(UITransform).setContentSize(new Size(b.bw + 20, b.bh + 20));
        const gg = glow.addComponent(Graphics);

        const grpSet = new Set(group.map(cell => `${cell.r},${cell.c}`));
        const inGrp = (r: number, c: number) => grpSet.has(`${r},${c}`);
        const totalBW = this._level.gw * this._cw;
        const totalBH = this._level.gh * this._ch;
        const vx = (gc: number) => gc * this._cw - totalBW / 2 - b.cx;
        const vy = (gr: number) => totalBH / 2 - gr * this._ch - b.cy;
        type GV = [number, number];
        const gvk = (r: number, c: number) => `${r},${c}`;
        const adj = new Map<string, GV>();
        for (const { r, c } of group) {
            if (!inGrp(r - 1, c)) adj.set(gvk(r, c),       [r, c + 1]);
            if (!inGrp(r, c + 1)) adj.set(gvk(r, c + 1),   [r + 1, c + 1]);
            if (!inGrp(r + 1, c)) adj.set(gvk(r + 1, c + 1), [r + 1, c]);
            if (!inGrp(r, c - 1)) adj.set(gvk(r + 1, c),   [r, c]);
        }
        const visited = new Set<string>();
        const loops: GV[][] = [];
        for (const [startKey] of adj) {
            if (visited.has(startKey)) continue;
            const loop: GV[] = [];
            let [cr, cc] = startKey.split(',').map(Number);
            while (!visited.has(gvk(cr, cc))) {
                visited.add(gvk(cr, cc));
                loop.push([cr, cc]);
                const nxt = adj.get(gvk(cr, cc))!;
                cr = nxt[0]; cc = nxt[1];
            }
            if (loop.length) loops.push(loop);
        }
        const addLoopPaths = () => {
            for (const loop of loops) {
                gg.moveTo(vx(loop[0][1]), vy(loop[0][0]));
                for (let i = 1; i < loop.length; i++) gg.lineTo(vx(loop[i][1]), vy(loop[i][0]));
                gg.close();
            }
        };
        gg.lineWidth = 5;
        gg.strokeColor = new Color(254, 208, 92, 220);
        addLoopPaths();
        gg.stroke();
        gg.lineWidth = 12;
        gg.strokeColor = new Color(254, 208, 92, 50);
        addLoopPaths();
        gg.stroke();
        dragRoot.addChild(glow);
        setUILayer(glow);

        const duit = dragRoot.getComponent(UITransform)!;
        const groupPids = new Set<number>();
        for (const cell of group) {
            const pid = this._model.board[cell.r][cell.c];
            groupPids.add(pid);
            const n = this._byPid.get(pid);
            if (!n) continue;
            const w = n.worldPosition.clone();
            n.removeFromParent();
            dragRoot.addChild(n);
            n.setPosition(duit.convertToNodeSpaceAR(w));
        }

        this._dragRoot = dragRoot;
        dragRoot.setScale(1, 1, 1);
        tween(dragRoot)
            .to(0.12, { scale: new Vec3(DRAG_SCALE, DRAG_SCALE, 1) }, { easing: 'backOut' })
            .start();

        for (const [pid, n] of this._byPid) {
            if (groupPids.has(pid)) continue;
            let op = n.getComponent(UIOpacity);
            if (!op) op = n.addComponent(UIOpacity);
            op.opacity = 170;
        }

        AudioManager.instance.play('puzzle_pickup');
    }

    private _flattenDragGroup() {
        if (!this._dragRoot || !this._boardRoot) return;
        Tween.stopAllByTarget(this._dragRoot);
        this._dragRoot.setScale(1, 1, 1);
        const uit = this._boardRoot.getComponent(UITransform)!;
        const kids = [...this._dragRoot.children];
        for (const ch of kids) {
            if (ch.name === 'DragGlow' || ch.name === 'DragShadow') {
                ch.destroy();
                continue;
            }
            const w = ch.worldPosition.clone();
            ch.removeFromParent();
            this._boardRoot.addChild(ch);
            ch.setPosition(uit.convertToNodeSpaceAR(w));
        }
        this._dragRoot.destroy();
        this._dragRoot = null;
    }

    private _restoreDragVisuals() {
        this._flattenDragGroup();
        for (const n of this._byPid.values()) {
            const op = n.getComponent(UIOpacity);
            if (op) op.opacity = 255;
        }
        if (this._sepNode) {
            const sop = this._sepNode.getComponent(UIOpacity) || this._sepNode.addComponent(UIOpacity);
            sop.opacity = 255;
        }
        this._hideDropPreview();
        this._clearDisplaceHighlights();
        this._lastHoverOk = null;
    }

    /* ======== drop preview ======== */

    private _showDropPreview(group: CellRef[], dr: number, dc: number) {
        this._hideDropPreview();
        if (!this._model || !this._boardRoot) return;

        const previewRoot = new Node('Preview');
        previewRoot.addComponent(UITransform).setContentSize(new Size(1, 1));
        this._boardRoot.addChild(previewRoot);
        previewRoot.setSiblingIndex(0);

        for (const cell of group) {
            const targetR = cell.r + dr;
            const targetC = cell.c + dc;
            const pos = this._cellCenter(targetR, targetC);
            const pid = this._model.board[cell.r][cell.c];
            const ghost = new Node('Ghost');
            ghost.addComponent(UITransform).setContentSize(new Size(this._cw, this._ch));

            const sf = this._makeSpriteFrameForPid(pid);
            if (sf) {
                const sp = ghost.addComponent(Sprite);
                sp.sizeMode = Sprite.SizeMode.CUSTOM;
                sp.spriteFrame = sf;
            } else {
                const g = ghost.addComponent(Graphics);
                g.fillColor = new Color(254, 202, 87, 30);
                g.rect(-this._cw / 2, -this._ch / 2, this._cw, this._ch);
                g.fill();
            }
            const op = ghost.addComponent(UIOpacity);
            op.opacity = PREVIEW_OPACITY;
            ghost.setPosition(pos);
            previewRoot.addChild(ghost);
            setUILayer(ghost);
        }

        this._previewRoot = previewRoot;
        this._highlightDisplacedTiles(group, dr, dc);
    }

    private _hideDropPreview() {
        if (this._previewRoot) {
            this._previewRoot.destroy();
            this._previewRoot = null;
        }
    }

    private _highlightDisplacedTiles(group: CellRef[], dr: number, dc: number) {
        this._clearDisplaceHighlights();
        if (!this._model) return;

        const groupSet = new Set(group.map(c => `${c.r},${c.c}`));
        const newCells = group.map(c => ({ r: c.r + dr, c: c.c + dc }));

        for (const nc of newCells) {
            if (groupSet.has(`${nc.r},${nc.c}`)) continue;
            const pid = this._model.board[nc.r][nc.c];
            const n = this._byPid.get(pid);
            if (!n) continue;
            const highlight = new Node('DH');
            highlight.addComponent(UITransform).setContentSize(new Size(this._cw, this._ch));
            const g = highlight.addComponent(Graphics);
            g.fillColor = DISPLACE_TINT;
            g.rect(-this._cw / 2, -this._ch / 2, this._cw, this._ch);
            g.fill();
            g.lineWidth = 1.5;
            g.strokeColor = new Color(255, 170, 60, 100);
            g.rect(-this._cw / 2, -this._ch / 2, this._cw, this._ch);
            g.stroke();
            n.addChild(highlight);
            setUILayer(highlight);
            this._displaceNodes.push(highlight);
        }
    }

    private _clearDisplaceHighlights() {
        for (const n of this._displaceNodes) {
            if (n.isValid) n.destroy();
        }
        this._displaceNodes.length = 0;
    }

    /* ======== touch handlers ======== */

    private _onTouchStart(e: EventTouch) {
        if (this._ended || this._animating || !this._model || this._model.won) return;
        const loc = e.getUILocation();
        const local = this._boardRoot!.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(loc.x, loc.y, 0));
        const cell = this._cellAtLocal(local.x, local.y);
        if (!cell) return;
        const group = this._model.findGroup(cell.r, cell.c);
        this._lastHoverOk = null;
        const center = this._cellCenter(cell.r, cell.c);
        this._drag = {
            group,
            fromR: cell.r,
            fromC: cell.c,
            ox: local.x - center.x,
            oy: local.y - center.y,
            startX: local.x,
            startY: local.y,
        };
        this._applyDragLift(group);
    }

    private _onTouchMove(e: EventTouch) {
        if (!this._drag || !this._model || !this._dragRoot) return;
        const loc = e.getUILocation();
        const local = this._boardRoot!.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(loc.x, loc.y, 0));
        const t = this._cellAtLocal(local.x, local.y);
        let newHover: { dr: number; dc: number } | null = null;

        if (t && (t.r !== this._drag.fromR || t.c !== this._drag.fromC)) {
            const dr = t.r - this._drag.fromR;
            const dc = t.c - this._drag.fromC;
            const ok = this._drag.group.every((cell) => {
                const nr = cell.r + dr;
                const nc = cell.c + dc;
                return nr >= 0 && nr < this._model!.gh && nc >= 0 && nc < this._model!.gw;
            });
            newHover = ok ? { dr, dc } : null;
        }

        const prevHover = this._hover;
        this._hover = newHover;

        const hoverChanged = !prevHover && newHover
            || prevHover && !newHover
            || (prevHover && newHover && (prevHover.dr !== newHover.dr || prevHover.dc !== newHover.dc));

        if (hoverChanged) {
            if (newHover) {
                this._showDropPreview(this._drag.group, newHover.dr, newHover.dc);
            } else {
                this._hideDropPreview();
                this._clearDisplaceHighlights();
            }
        }

        const hoverOk = !!this._hover;
        if (hoverOk && !this._lastHoverOk) {
            AudioManager.instance.play('puzzle_slide');
        }
        this._lastHoverOk = hoverOk;

        const dx = local.x - this._drag.startX;
        const dy = local.y - this._drag.startY;
        this._dragRoot.setPosition(this._dragAnchor.x + dx, this._dragAnchor.y + dy, DRAG_LIFT_Z);
    }

    private _onTouchEnd() {
        if (!this._drag || !this._model || this._ended) return;
        const drag = this._drag;
        const hover = this._hover;
        this._drag = null;
        this._hover = null;

        this._restoreDragVisuals();

        if (!hover) {
            AudioManager.instance.play('click');
            this._layoutPiecesFromBoard(true);
            this.scheduleOnce(() => this._sortPiecesByBoardDepth(), ANIM_MS / 1000 + 0.02);
            return;
        }

        const prevGroupSize = drag.group.length;

        if (!this._model.trySwap(drag.group, hover.dr, hover.dc)) {
            AudioManager.instance.play('error');
            this._layoutPiecesFromBoard(true);
            this.scheduleOnce(() => this._sortPiecesByBoardDepth(), ANIM_MS / 1000 + 0.02);
            return;
        }

        this._moveCount++;
        if (this._moveLabel) this._moveLabel.string = `步数: ${this._moveCount}`;

        const newR = drag.group[0].r + hover.dr;
        const newC = drag.group[0].c + hover.dc;
        const newGroup = this._model.findGroup(newR, newC);
        const merged = newGroup.length > prevGroupSize;

        if (merged) {
            AudioManager.instance.play('puzzle_merge');
        } else {
            AudioManager.instance.play('puzzle_snap');
        }

        this._playBoardPulse();

        const snapCenter = this._cellCenter(newR, newC);
        if (merged) {
            this._spawnMergeParticles(snapCenter.x, snapCenter.y);
        } else {
            this._spawnSnapParticles(snapCenter.x, snapCenter.y);
        }

        this._animating = true;
        this._layoutPiecesFromBoard(true);
        this.scheduleOnce(() => {
            this._animating = false;
            this._sortPiecesByBoardDepth();
            this._drawSeparators();
            this._updateProgressBar();
            if (this._model!.checkWin()) {
                this._onWin();
            }
        }, ANIM_MS / 1000 + 0.02);
    }

    /* ======== effects ======== */

    private _playBoardPulse() {
        if (!this._boardRoot) return;
        Tween.stopAllByTarget(this._boardRoot);
        this._boardRoot.setScale(1, 1, 1);
        tween(this._boardRoot)
            .to(0.08, { scale: new Vec3(1.015, 1.015, 1) }, { easing: 'quadOut' })
            .to(0.11, { scale: Vec3.ONE }, { easing: 'quadIn' })
            .start();
    }

    private _spawnSnapParticles(cx: number, cy: number) {
        if (!this._boardRoot) return;
        const count = 6;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
            const speed = 50 + Math.random() * 80;
            const color = SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)];
            const size = 2.5 + Math.random() * 3;
            this._spawnParticle(this._boardRoot, cx, cy, color, size, 0.35, angle, speed);
        }
    }

    private _spawnMergeParticles(cx: number, cy: number) {
        if (!this._boardRoot) return;
        const count = 14;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
            const speed = 60 + Math.random() * 120;
            const color = SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)];
            const size = 3 + Math.random() * 4.5;
            this._spawnParticle(this._boardRoot, cx, cy, color, size, 0.45, angle, speed);
        }

        const ring = new Node('MergeRing');
        ring.addComponent(UITransform).setContentSize(new Size(1, 1));
        const rg = ring.addComponent(Graphics);
        rg.lineWidth = 3;
        rg.strokeColor = new Color(255, 214, 96, 200);
        rg.circle(0, 0, 30);
        rg.stroke();
        ring.setScale(0.5, 0.5, 1);
        ring.setPosition(cx, cy, 0);
        const rop = ring.addComponent(UIOpacity);
        rop.opacity = 255;
        this._boardRoot.addChild(ring);
        setUILayer(ring);
        tween(ring).to(0.3, { scale: new Vec3(3, 3, 1) }, { easing: 'quadOut' }).start();
        tween(rop).to(0.3, { opacity: 0 }, { easing: 'quadIn' }).start();
        this.scheduleOnce(() => { if (ring.isValid) ring.destroy(); }, 0.35);
    }

    private _spawnParticle(
        parent: Node, x: number, y: number,
        color: Color, size: number, lifetime: number,
        angle: number, speed: number,
    ) {
        const p = new Node('P');
        p.addComponent(UITransform).setContentSize(new Size(size * 2, size * 2));
        const g = p.addComponent(Graphics);
        g.fillColor = color;
        g.circle(0, 0, size);
        g.fill();
        const op = p.addComponent(UIOpacity);
        op.opacity = 255;
        p.setPosition(x, y, 0);
        p.setScale(1, 1, 1);
        parent.addChild(p);
        setUILayer(p);

        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        const endX = x + vx * lifetime;
        const endY = y + vy * lifetime;

        tween(p)
            .to(lifetime, { position: new Vec3(endX, endY, 0), scale: new Vec3(0.1, 0.1, 1) }, { easing: 'quadOut' })
            .start();
        tween(op)
            .delay(lifetime * 0.25)
            .to(lifetime * 0.75, { opacity: 0 }, { easing: 'quadIn' })
            .start();
        this.scheduleOnce(() => { if (p.isValid) p.destroy(); }, lifetime + 0.05);
    }

    private _playConfetti() {
        const parent = this.node;
        const count = 45;
        for (let i = 0; i < count; i++) {
            const delay = Math.random() * 0.6;
            this.scheduleOnce(() => {
                if (!parent.isValid) return;
                const x = (Math.random() - 0.5) * DESIGN_WIDTH * 0.9;
                const startY = DESIGN_HEIGHT / 2 + 30;
                const endY = -DESIGN_HEIGHT / 2 - 30;
                const drift = (Math.random() - 0.5) * 100;
                const duration = 1.6 + Math.random() * 1.0;
                const color = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
                const w = 4 + Math.random() * 5;
                const h = w * (0.6 + Math.random() * 0.8);

                const c = new Node('C');
                c.addComponent(UITransform).setContentSize(new Size(w, h));
                const g = c.addComponent(Graphics);
                g.fillColor = color;
                g.roundRect(-w / 2, -h / 2, w, h, 1);
                g.fill();
                const op = c.addComponent(UIOpacity);
                op.opacity = 230;
                c.setPosition(x, startY, 0);
                parent.addChild(c);
                setUILayer(c);

                tween(c)
                    .to(duration, { position: new Vec3(x + drift, endY, 0) }, { easing: 'quadIn' })
                    .call(() => c.destroy())
                    .start();

                const flipDur = 0.12 + Math.random() * 0.15;
                tween(c)
                    .repeatForever(
                        tween(c)
                            .to(flipDur, { scale: new Vec3(1, 0.2, 1) })
                            .to(flipDur, { scale: new Vec3(1, 1, 1) })
                    )
                    .start();
            }, delay);
        }
    }

    /* ======== update ======== */

    update(dt: number) {
        if (this._ended || !this._timerActive || !this._model || this._model.won) return;
        this._timerRemaining -= dt * 1000;
        if (this._timerRemaining <= 0) {
            this._timerRemaining = 0;
            this._timerActive = false;
            this._showFail();
        }
        this._updateTimerLabel();
    }

    private _updateTimerLabel() {
        if (!this._timerLabel) return;
        const sec = Math.max(0, Math.ceil(this._timerRemaining / 1000));
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        this._timerLabel.string = `⏱ ${m}:${s.toString().padStart(2, '0')}`;

        const isLow = this._timerRemaining > 0 && this._timerRemaining < 30000;
        this._timerLabel.color = isLow
            ? new Color(255, 71, 87, 255)
            : new Color(254, 202, 87, 255);

        if (isLow && this._timerActive) {
            const phase = (Date.now() % 800) / 800;
            const s2 = 1 + 0.06 * Math.sin(phase * Math.PI * 2);
            this._timerLabel.node.setScale(s2, s2, 1);
        } else {
            this._timerLabel.node.setScale(1, 1, 1);
        }
    }

    /* ======== end states ======== */

    private _onWin() {
        if (this._ended || !this._model) return;
        this._model.won = true;
        this._ended = true;
        this._timerActive = false;
        AudioManager.instance.play('puzzle_win');

        if (this._boardRoot) {
            Tween.stopAllByTarget(this._boardRoot);
            tween(this._boardRoot)
                .to(0.14, { scale: new Vec3(1.06, 1.06, 1) }, { easing: 'backOut' })
                .delay(0.06)
                .to(0.2, { scale: Vec3.ONE }, { easing: 'quadInOut' })
                .start();

            this._drawSeparators();
            this._updateProgressBar();
        }

        this._playConfetti();

        this._playBoardGoldenFlash();

        const granted = DataManager.instance.tryGrantSlideDailyReward(
            this._playDateKey,
            this._todayKey,
            SLIDE_PUZZLE_DAILY_REWARD_COINS
        );
        if (granted > 0) {
            Toast.show(`完成！+${granted} 金币`, 2200);
        } else {
            Toast.show('完成！', 1800);
        }
        this.scheduleOnce(() => this._showOverlay(true), 0.8);
    }

    private _playBoardGoldenFlash() {
        if (!this._boardRoot) return;
        const bw = this._level.gw * this._cw;
        const bh = this._level.gh * this._ch;
        const flash = new Node('Flash');
        flash.addComponent(UITransform).setContentSize(new Size(bw + 12, bh + 12));
        const g = flash.addComponent(Graphics);
        g.lineWidth = 4;
        g.strokeColor = new Color(254, 210, 90, 255);
        g.roundRect(-(bw + 12) / 2, -(bh + 12) / 2, bw + 12, bh + 12, 14);
        g.stroke();
        const op = flash.addComponent(UIOpacity);
        op.opacity = 255;
        this._boardRoot.addChild(flash);
        setUILayer(flash);

        tween(op).to(0.15, { opacity: 255 }).to(0.6, { opacity: 0 }, { easing: 'quadIn' }).start();
        tween(flash).to(0.4, { scale: new Vec3(1.04, 1.04, 1) }, { easing: 'quadOut' }).start();
        this.scheduleOnce(() => { if (flash.isValid) flash.destroy(); }, 0.8);
    }

    private _showFail() {
        if (this._ended) return;
        this._ended = true;
        this._timerActive = false;
        this._showOverlay(false);
    }

    private _showOverlay(win: boolean) {
        if (this._overlay) return;
        const o = new Node('Result');
        o.addComponent(UITransform).setContentSize(new Size(DESIGN_WIDTH, DESIGN_HEIGHT));
        const oOp = o.addComponent(UIOpacity);
        oOp.opacity = 0;

        const g = o.addComponent(Graphics);
        g.fillColor = new Color(0, 0, 0, 200);
        g.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
        g.fill();

        const title = new Node('RT');
        title.addComponent(UITransform).setContentSize(new Size(400, 60));
        const tl = title.addComponent(Label);
        tl.string = win ? '通关' : '时间到';
        tl.fontSize = 40;
        tl.color = Color.WHITE;
        title.setPosition(0, 80, 0);
        o.addChild(title);

        if (win && this._moveCount > 0) {
            const stats = new Node('Stats');
            stats.addComponent(UITransform).setContentSize(new Size(400, 30));
            const sl = stats.addComponent(Label);
            const sec = Math.max(0, this._level.timeSeconds - Math.ceil(this._timerRemaining / 1000));
            sl.string = `用时 ${sec}s · ${this._moveCount} 步`;
            sl.fontSize = 18;
            sl.color = new Color(200, 200, 200, 255);
            stats.setPosition(0, 30, 0);
            o.addChild(stats);
        }

        const btn = new Node('Back');
        btn.addComponent(UITransform).setContentSize(new Size(220, 56));
        const btnBg = new Node('Bg');
        btnBg.addComponent(UITransform).setContentSize(new Size(220, 56));
        const bgG = btnBg.addComponent(Graphics);
        bgG.fillColor = new Color(80, 180, 140, 255);
        bgG.roundRect(-110, -28, 220, 56, 14);
        bgG.fill();
        btn.addChild(btnBg);
        const bl = new Node('BL');
        bl.addComponent(UITransform).setContentSize(new Size(200, 48));
        const lbl = bl.addComponent(Label);
        lbl.string = win ? '返回' : '返回';
        lbl.fontSize = 24;
        lbl.color = Color.WHITE;
        btn.addChild(bl);
        btn.setPosition(0, -40, 0);
        btn.on(Node.EventType.TOUCH_END, () => this._close(), this);
        o.addChild(btn);

        if (!win) {
            const retry = new Node('Retry');
            retry.addComponent(UITransform).setContentSize(new Size(220, 56));
            const retryBg = new Node('Bg');
            retryBg.addComponent(UITransform).setContentSize(new Size(220, 56));
            const rg = retryBg.addComponent(Graphics);
            rg.fillColor = new Color(70, 130, 200, 255);
            rg.roundRect(-110, -28, 220, 56, 14);
            rg.fill();
            retry.addChild(retryBg);
            const rl = new Node('RL');
            rl.addComponent(UITransform).setContentSize(new Size(200, 48));
            const rlbl = rl.addComponent(Label);
            rlbl.string = '再试一次';
            rlbl.fontSize = 24;
            rlbl.color = Color.WHITE;
            retry.addChild(rl);
            retry.setPosition(0, -120, 0);
            retry.on(Node.EventType.TOUCH_END, () => this._retry(), this);
            o.addChild(retry);
        }

        this.node.addChild(o);
        setUILayer(o);
        this._overlay = o;

        tween(oOp).to(0.25, { opacity: 255 }, { easing: 'quadOut' }).start();
    }

    private _retry() {
        const parent = this.node.parent;
        const key = this._playDateKey;
        this.node.destroy();
        if (parent) SlidePuzzleController.openOnParent(parent, key);
    }
}
