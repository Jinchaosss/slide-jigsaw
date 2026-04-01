import { _decorator, Component, Node, Label, UIOpacity, tween, Vec3, Color, UITransform, Graphics, Size } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('Toast')
export class Toast extends Component {
    private static _instance: Toast | null = null;
    private _label: Label | null = null;
    private _opacity: UIOpacity | null = null;
    private _timer: number = 0;

    static show(msg: string, duration: number = 1500) {
        if (this._instance) {
            this._instance._showMessage(msg, duration);
        }
    }

    static createToastNode(): Node {
        const node = new Node('Toast');
        node.addComponent(UITransform).setContentSize(new Size(400, 60));

        const bg = node.addComponent(Graphics);
        bg.fillColor = new Color(93, 78, 55, 230);
        bg.roundRect(-200, -30, 400, 60, 14);
        bg.fill();

        const labelNode = new Node('Label');
        labelNode.addComponent(UITransform).setContentSize(new Size(400, 60));
        const label = labelNode.addComponent(Label);
        label.string = '';
        label.fontSize = 28;
        label.color = new Color(255, 255, 255, 255);
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.overflow = Label.Overflow.NONE;
        node.addChild(labelNode);

        const opacity = node.addComponent(UIOpacity);
        opacity.opacity = 0;

        node.addComponent(Toast);
        return node;
    }

    onLoad() {
        Toast._instance = this;
        this._label = this.node.getChildByName('Label')!.getComponent(Label);
        this._opacity = this.node.getComponent(UIOpacity);
        this.node.active = false;
    }

    private _showMessage(msg: string, duration: number) {
        if (!this._label || !this._opacity) return;

        this.node.active = true;
        this._label.string = msg;

        const bg = this.node.getComponent(Graphics);
        if (bg) {
            const width = Math.max(200, msg.length * 30 + 60);
            this.node.getComponent(UITransform)!.setContentSize(new Size(width, 60));
            bg.clear();
            bg.fillColor = new Color(93, 78, 55, 230);
            bg.roundRect(-width / 2, -30, width, 60, 14);
            bg.fill();
        }

        tween(this.node).stop();
        tween(this._opacity).stop();

        this.node.setScale(new Vec3(0.8, 0.8, 1));
        this._opacity.opacity = 255;

        tween(this.node)
            .to(0.2, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' })
            .start();

        if (this._timer) {
            clearTimeout(this._timer);
        }
        this._timer = setTimeout(() => {
            tween(this._opacity!)
                .to(0.3, { opacity: 0 })
                .call(() => { this.node.active = false; })
                .start();
        }, duration) as unknown as number;
    }

    onDestroy() {
        if (Toast._instance === this) {
            Toast._instance = null;
        }
        if (this._timer) {
            clearTimeout(this._timer);
        }
    }
}
