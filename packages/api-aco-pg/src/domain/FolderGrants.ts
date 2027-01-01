import type { FolderPermission } from "@webiny/api-aco/flp/flp.types.js";

/* A row of the catalog's grants table, without its tenant. */
export interface IFolderGrantRow {
    folder_id: string;
    /* A folder's grants have an order. */
    position: number;
    target: FolderPermission["target"];
    level: FolderPermission["level"];
}

/* A folder with the permissions that its entry has. */
export interface PermittedFolder {
    id: string;
    permissions: FolderPermission[];
}

/* The grants of a tenant's folders. */
export class FolderGrants {
    private constructor(private readonly byFolder: Map<string, IFolderGrantRow[]>) {}

    static from(rows: IFolderGrantRow[]): FolderGrants {
        const byFolder = new Map<string, IFolderGrantRow[]>();
        for (const row of rows) {
            const grants = byFolder.get(row.folder_id);
            if (grants) {
                grants.push(row);
            } else {
                byFolder.set(row.folder_id, [row]);
            }
        }
        return new FolderGrants(byFolder);
    }

    /*
     * Only of the folders' own permissions: inherited ones are worked out when reading, and the ones from
     * code are never stored.
     */
    static ofFolders(folders: PermittedFolder[]): FolderGrants {
        const rows = folders.flatMap(({ id, permissions }) => {
            return permissions
                .filter(({ plugin, inheritedFrom }) => {
                    return !plugin && !inheritedFrom?.startsWith("parent:");
                })
                .map(({ target, level }, position) => ({ folder_id: id, position, target, level }));
        });
        return FolderGrants.from(rows);
    }

    /* The folders whose grants aren't the same in both, also when only one has any. */
    listChangedFolderIds(other: FolderGrants): string[] {
        const ids = new Set([...this.byFolder.keys(), ...other.byFolder.keys()]);
        return [...ids].filter(id => this.toContent(id) !== other.toContent(id));
    }

    listRowsOf(folderIds: string[]): IFolderGrantRow[] {
        return folderIds.flatMap(id => this.byFolder.get(id) ?? []);
    }

    private toContent(folderId: string): string {
        const grants = this.byFolder.get(folderId) ?? [];
        const sorted = [...grants].sort((a, b) => a.position - b.position);
        return JSON.stringify(
            sorted.map(({ position, target, level }) => [position, target, level])
        );
    }
}
