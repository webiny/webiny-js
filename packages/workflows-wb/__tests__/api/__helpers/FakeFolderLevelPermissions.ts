import { FolderLevelPermissions } from "@webiny/api-aco/features/flp/FolderLevelPermissions/index.js";
import { CanAccessFolder } from "@webiny/api-aco/features/flp/FolderLevelPermissions/useCases/index.js";
import { CanAccessFolderContent } from "@webiny/api-aco/features/flp/FolderLevelPermissions/useCases/index.js";
import { type CanAccessFolderContentParams } from "@webiny/api-aco/features/flp/FolderLevelPermissions/useCases/index.js";
import { type CanAccessFolderParams } from "@webiny/api-aco/features/flp/FolderLevelPermissions/useCases/index.js";
import type { FolderAccessLevel } from "@webiny/api-aco/types.js";
import type { FolderPermission } from "@webiny/api-aco/types.js";
import type { ListFlpsParams } from "@webiny/api-aco/types.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";

export const folderLevels = new Map<string, Map<string, FolderAccessLevel>>();

export const folderTeams = { enabled: false };

export const folderPermissionLists = { count: 0 };

export const toFolderPermissions = (levels: Map<string, FolderAccessLevel>): FolderPermission[] => {
    return [...levels.entries()].map(([userId, level]) => {
        return { target: `admin:${userId}`, level };
    });
};

interface FolderPermissionsListItem {
    id: string;
    permissions: FolderPermission[];
}

class FakeFolderLevelPermissionsImpl implements FolderLevelPermissions.Interface {
    public constructor(private identityContext: IdentityContext.Interface) {}

    public canUseFolderLevelPermissions(enabled?: boolean): boolean {
        if (enabled === false) {
            return false;
        }
        return this.identityContext.getIdentity().type === "admin";
    }

    public canUseTeams(): boolean {
        return folderTeams.enabled;
    }

    public canCreateFolderInRoot(): boolean {
        return true;
    }

    public permissionsIncludeNonInheritedPermissions(): boolean {
        return false;
    }

    public async canAccessFolder(params: CanAccessFolderParams): Promise<boolean> {
        if (!this.canUseFolderLevelPermissions()) {
            return true;
        }
        return new CanAccessFolder(this.identityContext).execute(params);
    }

    public async canAccessFolderContent(params: CanAccessFolderContentParams): Promise<boolean> {
        return new CanAccessFolderContent(this.identityContext).execute(params);
    }

    public async ensureCanAccessFolder(): Promise<void> {
        return;
    }

    public async ensureCanAccessFolderContent(): Promise<void> {
        return;
    }

    public async canManageFolderContent(): Promise<boolean> {
        return true;
    }

    public async canManageFolderStructure(): Promise<boolean> {
        return true;
    }

    public async canManageFolderPermissions(): Promise<boolean> {
        return true;
    }

    public async getDefaultPermissions(
        permissions: FolderPermission[]
    ): Promise<FolderPermission[]> {
        if (permissions.length === 0) {
            const identity = this.identityContext.getIdentity();
            return [{ target: `admin:${identity.id}`, level: "owner" }];
        }
        return permissions;
    }

    public async listFolderLevelPermissions(
        params: ListFlpsParams
    ): Promise<FolderPermissionsListItem[]> {
        if (!params.where.parentId && !params.where.path_startsWith) {
            throw new Error("Missing required parameters.");
        }
        folderPermissionLists.count++;
        return [...folderLevels.entries()].map(([id, levels]) => {
            return { id, permissions: toFolderPermissions(levels) };
        });
    }

    public async getFolderLevelPermissions(id: string): Promise<FolderPermission[]> {
        const levels = folderLevels.get(id);
        if (!levels) {
            const identity = this.identityContext.getIdentity();
            return [{ target: `admin:${identity.id}`, level: "owner" }];
        }
        return toFolderPermissions(levels);
    }
}

export const FakeFolderLevelPermissions = FolderLevelPermissions.createImplementation({
    implementation: FakeFolderLevelPermissionsImpl,
    dependencies: [IdentityContext]
});
