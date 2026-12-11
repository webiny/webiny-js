import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { RestoredEntry, TombstoneVm } from "./abstractions.js";

// Placeholders (7f Decision 13).
const RESTORED_ONE_SUFFIX = "is restored with the next sync.";
const RESTORED_MANY_SUFFIX = "nodes are restored with the next sync.";
const UNTITLED_NODE = "The node";

/** The "Deleted in this copy" nodes and what is said when they are restored. */
export class CopyTombstones {
    private constructor(
        private readonly tombstones: EditorNode[],
        private readonly typeLabel: (type: string) => string
    ) {}

    static from(tombstones: EditorNode[], typeLabel: (type: string) => string): CopyTombstones {
        return new CopyTombstones(tombstones, typeLabel);
    }

    toVms(): TombstoneVm[] {
        return this.tombstones.map(node => {
            const titleIsTypeLabel = !node.title;
            const title = node.title ? node.title : this.typeLabel(node.type);
            return { id: node.id, title, titleIsTypeLabel };
        });
    }

    /** The nodes with these ids, as they are listed after a restore. */
    restoredEntries(ids: string[]): RestoredEntry[] {
        return this.toVms()
            .filter(item => ids.includes(item.id))
            .map(item => ({
                id: item.id,
                title: item.title,
                titleIsTypeLabel: item.titleIsTypeLabel
            }));
    }

    restoredText(ids: string[]): string {
        if (ids.length !== 1) {
            return `${ids.length} ${RESTORED_MANY_SUFFIX}`;
        }
        const tombstone = this.toVms().find(item => item.id === ids[0]);
        const title = tombstone ? tombstone.title : UNTITLED_NODE;
        return `${title} ${RESTORED_ONE_SUFFIX}`;
    }
}
