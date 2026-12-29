import { CatalogFolder } from "./CatalogFolder.js";
import type { DescribedFolder } from "./CatalogFolder.js";

/* Folders whose place in the catalog is worked out together, in any order. */
export class FolderTree {
    private constructor(
        private readonly above: CatalogFolder[],
        private readonly byParent: Map<string | null, DescribedFolder[]>
    ) {}

    /* `above` are other folders that these can be in. They stay where they are. */
    static from(folders: DescribedFolder[], above: CatalogFolder[] = []): FolderTree {
        const known = new Set([...folders, ...above].map(folder => folder.id));
        const byParent = new Map<string | null, DescribedFolder[]>();
        for (const folder of folders) {
            // One whose parent is nowhere is at the top.
            const parentId =
                folder.parentId !== null && known.has(folder.parentId) ? folder.parentId : null;
            const siblings = byParent.get(parentId);
            if (siblings) {
                siblings.push(folder);
            } else {
                byParent.set(parentId, [folder]);
            }
        }
        return new FolderTree(above, byParent);
    }

    /*
     * From the top down, because the paths of a folder start with its parent's. Folders that are inside
     * each other have no place, and neither has what is in them.
     */
    toCatalog(): CatalogFolder[] {
        const placed = [null, ...this.above].flatMap(parent => this.placeIn(parent));
        // It grows while it's read: every folder brings the ones that are in it.
        for (const folder of placed) {
            this.placeIn(folder).forEach(child => placed.push(child));
        }
        return placed;
    }

    private placeIn(parent: CatalogFolder | null): CatalogFolder[] {
        const folders = this.byParent.get(parent?.id ?? null) ?? [];
        return folders.map(folder => CatalogFolder.place(folder, parent));
    }
}
