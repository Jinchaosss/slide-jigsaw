import { _decorator, Component, Node, UITransform, Size, Widget, Color, Graphics, Label, UIOpacity, Layers } from 'cc';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from './data/GameConfig';
import { DailyPuzzleMenu } from './puzzle/DailyPuzzleMenu';
import { SlidePuzzleController } from './puzzle/SlidePuzzleController';
import { Toast } from './ui/Toast';
import { setUILayer } from './utils/UIHelper';
import { PuzzleDayUtil } from './utils/PuzzleDayUtil';

const { ccclass, property } = _decorator;

@ccclass('GameEntry')
export class GameEntry extends Component {
    private _popupLayer: Node | null = null;

    onLoad() {
        if (!this.node.getComponent(UITransform)) {
            const ut = this.node.addComponent(UITransform);
            ut.setContentSize(DESIGN_WIDTH, DESIGN_HEIGHT);
        }

        this._buildUI();
    }

    private _buildUI() {
        // Background
        const bg = new Node('Background');
        bg.addComponent(UITransform).setContentSize(new Size(DESIGN_WIDTH, DESIGN_HEIGHT));
        const g = bg.addComponent(Graphics);
        g.fillColor = new Color(15, 14, 23, 255);
        g.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
        g.fill();
        this.node.addChild(bg);

        // Title
        const title = new Node('Title');
        title.addComponent(UITransform).setContentSize(new Size(500, 60));
        const tl = title.addComponent(Label);
        tl.string = 'Slide Jigsaw';
        tl.fontSize = 40;
        tl.color = new Color(254, 202, 87, 255);
        title.setPosition(0, 200, 0);
        this.node.addChild(title);

        // Subtitle
        const sub = new Node('Subtitle');
        sub.addComponent(UITransform).setContentSize(new Size(500, 36));
        const sl = sub.addComponent(Label);
        sl.string = '每日滑动拼图';
        sl.fontSize = 20;
        sl.color = new Color(200, 200, 200, 255);
        sub.setPosition(0, 150, 0);
        this.node.addChild(sub);

        // Play Today button
        const playBtn = new Node('PlayBtn');
        playBtn.addComponent(UITransform).setContentSize(new Size(280, 64));
        const btnBg = new Node('Bg');
        btnBg.addComponent(UITransform).setContentSize(new Size(280, 64));
        const bg2 = btnBg.addComponent(Graphics);
        bg2.fillColor = new Color(95, 39, 205, 220);
        bg2.roundRect(-140, -32, 280, 64, 16);
        bg2.fill();
        playBtn.addChild(btnBg);
        const btnLabel = new Node('Label');
        btnLabel.addComponent(UITransform).setContentSize(new Size(260, 56));
        const bl = btnLabel.addComponent(Label);
        bl.string = '开始今日拼图';
        bl.fontSize = 26;
        bl.color = Color.WHITE;
        playBtn.addChild(btnLabel);
        playBtn.setPosition(0, 30, 0);
        playBtn.on(Node.EventType.TOUCH_END, () => {
            const todayKey = PuzzleDayUtil.getTodayKey();
            this._openPuzzle(todayKey);
        }, this);
        this.node.addChild(playBtn);

        // Browse button
        const browseBtn = new Node('BrowseBtn');
        browseBtn.addComponent(UITransform).setContentSize(new Size(280, 64));
        const browseBg = new Node('Bg');
        browseBg.addComponent(UITransform).setContentSize(new Size(280, 64));
        const bg3 = browseBg.addComponent(Graphics);
        bg3.fillColor = new Color(47, 53, 66, 250);
        bg3.roundRect(-140, -32, 280, 64, 16);
        bg3.fill();
        bg3.lineWidth = 1.5;
        bg3.strokeColor = new Color(254, 202, 87, 100);
        bg3.roundRect(-140, -32, 280, 64, 16);
        bg3.stroke();
        browseBtn.addChild(browseBg);
        const browseLabel = new Node('Label');
        browseLabel.addComponent(UITransform).setContentSize(new Size(260, 56));
        const brl = browseLabel.addComponent(Label);
        brl.string = '往期谜题';
        brl.fontSize = 22;
        brl.color = new Color(254, 202, 87, 255);
        browseBtn.addChild(browseLabel);
        browseBtn.setPosition(0, -60, 0);
        browseBtn.on(Node.EventType.TOUCH_END, () => this._showMenu(), this);
        this.node.addChild(browseBtn);

        // Popup layer
        this._popupLayer = new Node('PopupLayer');
        this._popupLayer.addComponent(UITransform).setContentSize(new Size(DESIGN_WIDTH, DESIGN_HEIGHT));
        this.node.addChild(this._popupLayer);

        // Toast
        const toastNode = Toast.createToastNode();
        toastNode.setPosition(0, -200, 0);
        this.node.addChild(toastNode);

        setUILayer(this.node);
    }

    private _showMenu() {
        if (!this._popupLayer) return;
        const menu = DailyPuzzleMenu.createNode(
            (dateKey: string) => {
                menu.destroy();
                this._openPuzzle(dateKey);
            },
            () => {
                menu.destroy();
            }
        );
        this._popupLayer.addChild(menu);
    }

    private _openPuzzle(dateKey: string) {
        if (!this._popupLayer) return;
        SlidePuzzleController.openOnParent(this._popupLayer, dateKey);
    }
}
