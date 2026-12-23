import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";

export class NodeSearch {
    public static ids(
        tree: EditorNode[],
        text: string,
        label: (node: EditorNode) => string,
        typeLabel: (type: string) => string,
        only: ReadonlySet<string> | null
    ): string[] | null {
        const needle = text.trim().toLowerCase();
        if (!needle) {
            return null;
        }
        const result: string[] = [];
        const walk = (nodes: EditorNode[]): boolean => {
            let found = false;
            for (const node of nodes) {
                const at = result.length;
                result.push(node.id);
                const childFound = walk(node.children);
                const allowed = only === null || only.has(node.id);
                if (childFound || (allowed && NodeSearch.matches(node, needle, label, typeLabel))) {
                    found = true;
                    continue;
                }
                result.splice(at, 1);
            }
            return found;
        };
        walk(tree);
        return result;
    }

    private static matches(
        node: EditorNode,
        text: string,
        label: (node: EditorNode) => string,
        typeLabel: (type: string) => string
    ): boolean {
        const url = node.data.url;
        const values = [label(node), typeLabel(node.type), typeof url === "string" ? url : ""];
        return values.some(value => value.toLowerCase().includes(text));
    }
}
