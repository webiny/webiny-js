import type { AppFolder } from "~/admin/editor/domain/types.js";

export interface FolderNode {
    id: string;
    title: string;
    parentId: string | null;
}

export class AppFolders {
    public static build(folders: FolderNode[], rootId: string): AppFolder[] {
        const listed = folders.filter(folder => folder.id !== rootId);
        const byId = new Map<string, FolderNode>();
        for (const folder of listed) {
            byId.set(folder.id, folder);
        }

        return listed.map(folder => {
            return { id: folder.id, path: AppFolders.buildPath(folder, byId) };
        });
    }

    private static buildPath(folder: FolderNode, byId: ReadonlyMap<string, FolderNode>): string {
        const titles: string[] = [folder.title];
        const visited = new Set<string>([folder.id]);
        let parentId = folder.parentId;

        while (parentId !== null) {
            const parent = byId.get(parentId);
            if (!parent || visited.has(parent.id)) {
                break;
            }
            titles.unshift(parent.title);
            visited.add(parent.id);
            parentId = parent.parentId;
        }

        return `/${titles.join("/")}`;
    }
}
