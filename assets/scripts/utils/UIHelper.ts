import { Node, Layers } from 'cc';

export function setUILayer(node: Node) {
    node.layer = Layers.Enum.UI_2D;
    for (const child of node.children) {
        setUILayer(child);
    }
}
