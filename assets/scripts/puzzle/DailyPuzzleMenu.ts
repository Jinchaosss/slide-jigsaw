import {
    BlockInputEvents,
    Color,
    Graphics,
    Label,
    Node,
    Size,
    UITransform,
    UIOpacity,
} from 'cc';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../data/GameConfig';
import { PuzzleDayUtil } from '../utils/PuzzleDayUtil';
import { setUILayer } from '../utils/UIHelper';

const LIST_DAYS = 14;

export class DailyPuzzleMenu {
    /**
     * @param onPick 用户选择某一题目日
     * @param onClose 点击关闭
     */
    static createNode(onPick: (dateKey: string) => void, onClose: () => void): Node {
        const root = new Node('DailyPuzzleMenu');
        root.addComponent(UITransform).setContentSize(new Size(DESIGN_WIDTH, DESIGN_HEIGHT));
        root.addComponent(BlockInputEvents);
        root.addComponent(UIOpacity).opacity = 255;

        const dim = new Node('Dim');
        dim.addComponent(UITransform).setContentSize(new Size(DESIGN_WIDTH, DESIGN_HEIGHT));
        const dg = dim.addComponent(Graphics);
        dg.fillColor = new Color(0, 0, 0, 180);
        dg.rect(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2, DESIGN_WIDTH, DESIGN_HEIGHT);
        dg.fill();
        dim.on(Node.EventType.TOUCH_END, onClose, root);
        root.addChild(dim);

        const panel = new Node('Panel');
        panel.addComponent(UITransform).setContentSize(new Size(560, 920));
        const pg = panel.addComponent(Graphics);
        pg.fillColor = new Color(47, 53, 66, 250);
        pg.roundRect(-280, -460, 560, 920, 20);
        pg.fill();
        panel.setPosition(0, 0, 0);
        root.addChild(panel);

        const title = new Node('Title');
        title.addComponent(UITransform).setContentSize(new Size(500, 44));
        const tl = title.addComponent(Label);
        tl.string = '每日谜题 · 滑动拼图';
        tl.fontSize = 26;
        tl.color = new Color(254, 202, 87, 255);
        title.setPosition(0, 400, 0);
        panel.addChild(title);

        const hint = new Node('Hint');
        hint.addComponent(UITransform).setContentSize(new Size(500, 36));
        const hl = hint.addComponent(Label);
        hl.string = '仅「今日」首通可得金币';
        hl.fontSize = 16;
        hl.color = new Color(180, 180, 180, 255);
        hint.setPosition(0, 360, 0);
        panel.addChild(hint);

        const closeRow = new Node('CloseRow');
        closeRow.addComponent(UITransform).setContentSize(new Size(80, 44));
        closeRow.setPosition(240, 400, 0);
        const cxNode = new Node('X');
        cxNode.addComponent(UITransform).setContentSize(new Size(80, 44));
        const cx = cxNode.addComponent(Label);
        cx.string = '✕';
        cx.fontSize = 32;
        cx.color = Color.WHITE;
        closeRow.addChild(cxNode);
        closeRow.on(Node.EventType.TOUCH_END, onClose, root);
        panel.addChild(closeRow);

        const todayKey = PuzzleDayUtil.getTodayKey();
        let y = 300;
        for (let i = 0; i < LIST_DAYS; i++) {
            const dateKey = i === 0 ? todayKey : PuzzleDayUtil.addDaysToKey(todayKey, -i);
            const row = DailyPuzzleMenu._row(dateKey, i === 0, () => onPick(dateKey));
            row.setPosition(0, y, 0);
            panel.addChild(row);
            y -= 56;
        }

        setUILayer(root);
        return root;
    }

    private static _row(dateKey: string, isToday: boolean, onTap: () => void): Node {
        const row = new Node(`Row_${dateKey}`);
        row.addComponent(UITransform).setContentSize(new Size(480, 48));
        const bgNode = new Node('Bg');
        bgNode.addComponent(UITransform).setContentSize(new Size(480, 48));
        const bg = bgNode.addComponent(Graphics);
        bg.fillColor = new Color(255, 255, 255, 25);
        bg.roundRect(-240, -24, 480, 48, 10);
        bg.fill();
        row.addChild(bgNode);
        const lab = new Node('L');
        lab.addComponent(UITransform).setContentSize(new Size(460, 40));
        const l = lab.addComponent(Label);
        l.string = isToday ? `今日  ${dateKey}` : `往期  ${dateKey}`;
        l.fontSize = 20;
        l.color = isToday ? new Color(254, 202, 87, 255) : Color.WHITE;
        l.horizontalAlign = Label.HorizontalAlign.LEFT;
        lab.setPosition(-220, 0, 0);
        row.addChild(lab);
        row.on(Node.EventType.TOUCH_END, onTap, row);
        return row;
    }
}
