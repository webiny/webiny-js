import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FolderLevelPermissions } from "@webiny/api-aco/features/flp/FolderLevelPermissions/index.js";
import { ROOT_FOLDER } from "@webiny/api-aco/constants.js";
import { CmsFolderType } from "~/shared/CmsFolderType.js";
import type { FolderReadRule } from "@webiny/workflows/api/features/identity/FolderReadRule.js";
import { CmsEntryDeniedFolders as Abstraction } from "./abstractions.js";

class CmsEntryDeniedFoldersImpl implements Abstraction.Interface {
    private readonly cache = new Map<string, string[]>();

    public constructor(
        private identityContext: IdentityContext.Interface,
        private folderLevelPermissions: FolderLevelPermissions.Interface
    ) {}

    public async listDeniedFolderIds(modelIds: string[]): Promise<string[]> {
        if (!this.folderLevelPermissions.canUseFolderLevelPermissions()) {
            return [];
        }
        const identity = this.identityContext.getIdentity();
        const uniqueModelIds = [...new Set(modelIds)];
        const deniedPerType = await Promise.all(
            uniqueModelIds.map(modelId => {
                const type = CmsFolderType.forModel(modelId).toString();
                return this.listDeniedOfType(identity.id, type);
            })
        );
        return deniedPerType.flat();
    }

    public async createFolderReadRule(modelIds: string[]): Promise<FolderReadRule> {
        const deniedIds = await this.listDeniedFolderIds(modelIds);
        const denied = new Set(deniedIds);
        return {
            canReadFolder: async (folderId: string): Promise<boolean> => !denied.has(folderId),
            deniesIndividually: async (): Promise<boolean> => true
        };
    }

    private async listDeniedOfType(identityId: string, type: string): Promise<string[]> {
        const key = `${identityId}#${type}`;
        const cached = this.cache.get(key);
        if (cached) {
            return [...cached];
        }

        const records = await this.folderLevelPermissions.listFolderLevelPermissions({
            where: { type, path_startsWith: `${ROOT_FOLDER}/` }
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
        this.cache.set(key, denied);
        return [...denied];
    }
}

export const CmsEntryDeniedFolders = Abstraction.createImplementation({
    implementation: CmsEntryDeniedFoldersImpl,
    dependencies: [IdentityContext, FolderLevelPermissions]
});
