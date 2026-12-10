import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";

interface OriginalEntry {
    title: string | null;
    type: string;
}

/** The titles and types of the original's nodes, by node id (the copy's `sourceNodeId`). */
export class OriginalTitles {
    private constructor(private readonly entries: Map<string, OriginalEntry>) {}

    static from(tree: EditorNode[]): OriginalTitles {
        const entries = new Map<string, OriginalEntry>();
        OriginalTitles.collect(tree, entries);
        return new OriginalTitles(entries);
    }

    static empty(): OriginalTitles {
        return new OriginalTitles(new Map());
    }

    /** `null` for an unknown id and for an empty title. */
    titleOf(sourceNodeId: string): string | null {
        const entry = this.entries.get(sourceNodeId);
        if (!entry) {
            return null;
        }
        return entry.title;
    }

    typeOf(sourceNodeId: string): string | null {
        const entry = this.entries.get(sourceNodeId);
        if (!entry) {
            return null;
        }
        return entry.type;
    }

    private static collect(nodes: EditorNode[], entries: Map<string, OriginalEntry>): void {
        for (const node of nodes) {
            if (node.excludedFromSync) {
                continue;
            }
            const title = node.title ? node.title : null;
            entries.set(node.id, { title, type: node.type });
            OriginalTitles.collect(node.children, entries);
        }
    }
}
