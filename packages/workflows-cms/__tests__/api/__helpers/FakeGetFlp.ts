import { GetFlpUseCase } from "@webiny/api-aco/features/flp/GetFlp/index.js";
import type { FolderAccessLevel } from "@webiny/api-aco/types.js";
import type { FolderLevelPermission } from "@webiny/api-aco/types.js";
import type { FolderPermission } from "@webiny/api-aco/types.js";
import { folderLevels } from "./FakeFolderLevelPermissions.js";
import { toFolderPermissions } from "./FakeFolderLevelPermissions.js";

export const folderTeamLevels = new Map<string, Map<string, FolderAccessLevel>>();

export const folderRecordReads = { count: 0 };

class FakeGetFlpImpl implements GetFlpUseCase.Interface {
    public async execute(id: string): Promise<FolderLevelPermission | null> {
        folderRecordReads.count++;
        const levels = folderLevels.get(id);
        const teamLevels = folderTeamLevels.get(id);
        if (!levels && !teamLevels) {
            return null;
        }
        const permissions: FolderPermission[] = levels ? toFolderPermissions(levels) : [];
        for (const [slug, level] of teamLevels ?? []) {
            permissions.push({ target: `team:${slug}`, level });
        }
        return {
            id,
            parentId: "root",
            slug: id,
            path: id,
            type: "fake",
            permissions
        };
    }
}

export const FakeGetFlp = GetFlpUseCase.createImplementation({
    implementation: FakeGetFlpImpl,
    dependencies: []
});
