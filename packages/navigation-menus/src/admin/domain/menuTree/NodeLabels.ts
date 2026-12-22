import type { MenuTargetTitle } from "~/admin/domain/MenuBuildStatus.js";
import type { EditorNode } from "./EditorNode.js";
import { NodeTarget } from "./NodeTarget.js";

export interface NodeLabelsInput {
    typeLabel: (type: string) => string;
    /** From the menu's build, by node id. */
    built: Record<string, MenuTargetTitle>;
    /** The title a form loaded in this session for the node's current type and data; "" without one. */
    loadedTitle: (node: EditorNode) => string;
}

export class NodeLabels {
    private constructor(private readonly input: NodeLabelsInput) {}

    static create(input: NodeLabelsInput): NodeLabels {
        return new NodeLabels(input);
    }

    of(node: EditorNode): string {
        if (node.title?.trim()) {
            return node.title;
        }
        const titles = [this.builtTitle(node), this.input.loadedTitle(node), node.targetTitle];
        const title = titles.find(item => item?.trim());
        return title ?? this.input.typeLabel(node.type);
    }

    private builtTitle(node: EditorNode): string {
        const { built } = this.input;
        if (!Object.hasOwn(built, node.id)) {
            return "";
        }
        const entry = built[node.id];
        return NodeTarget.equals(entry, node) ? entry.title : "";
    }
}
