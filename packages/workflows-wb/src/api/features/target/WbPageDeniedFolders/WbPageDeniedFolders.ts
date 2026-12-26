import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FolderLevelPermissions } from "@webiny/api-aco/features/flp/FolderLevelPermissions/index.js";
import { ROOT_FOLDER } from "@webiny/api-aco/constants.js";
import { WB_PAGE_FOLDER_TYPE } from "~/api/constants.js";
import type { FolderReadRule } from "@webiny/workflows/api/features/identity/FolderReadRule.js";
import { WbPageDeniedFolders as Abstraction } from "./abstractions.js";

class WbPageDeniedFoldersImpl implements Abstraction.Interface {
    private readonly cache = new Map<string, string[]>();

    public constructor(
        private identityContext: IdentityContext.Interface,
        private folderLevelPermissions: FolderLevelPermissions.Interface
    ) {}

    public async listDeniedFolderIds(): Promise<string[]> {
        if (!this.folderLevelPermissions.canUseFolderLevelPermissions()) {
            return [];
        }
        const identity = this.identityContext.getIdentity();
        const cached = this.cache.get(identity.id);
        if (cached) {
            return [...cached];
        }

        const records = await this.folderLevelPermissions.listFolderLevelPermissions({
            where: { type: WB_PAGE_FOLDER_TYPE, path_startsWith: `${ROOT_FOLDER}/` }
        });
        const denied: string[] = [];
        for (const record of records) {
            // oxlint-disable-next-line no-await-in-loop -- in memory: the record carries its permissions.
            const canRead = await this.folderLevelPermissions.canAccessFolderContent({
                permissions: record.permissions,
                rwd: "r"
            });
            if (!canRead) {
                denied.push(record.id);
            }
        }
        this.cache.set(identity.id, denied);
        return [...denied];
    }

    public async createFolderReadRule(): Promise<FolderReadRule> {
        const deniedIds = await this.listDeniedFolderIds();
        const denied = new Set(deniedIds);
        return {
            canReadFolder: async (folderId: string): Promise<boolean> => !denied.has(folderId),
            deniesIndividually: async (): Promise<boolean> => true
        };
    }
}

export const WbPageDeniedFolders = Abstraction.createImplementation({
    implementation: WbPageDeniedFoldersImpl,
    dependencies: [IdentityContext, FolderLevelPermissions]
});
