import type { Container } from "@webiny/di";
import { FolderLevelPermissions } from "@webiny/api-aco/features/flp/FolderLevelPermissions/index.js";
import type { CanAccessFolderContentParams } from "@webiny/api-aco/features/flp/FolderLevelPermissions/useCases/index.js";
import type { CanAccessFolderParams } from "@webiny/api-aco/features/flp/FolderLevelPermissions/useCases/index.js";
import type { FolderLevelPermission } from "@webiny/api-aco/types.js";
import type { FolderPermission } from "@webiny/api-aco/types.js";
import type { ListFlpsParams } from "@webiny/api-aco/types.js";

interface FolderPermissionsListItem {
    id: string;
    permissions: FolderPermission[];
}

class FolderLevelPermissionsNotInUse implements FolderLevelPermissions.Interface {
    public constructor(private decoratee: FolderLevelPermissions.Interface) {}

    public canUseFolderLevelPermissions(): boolean {
        return false;
    }

    public canUseTeams(): boolean {
        return this.decoratee.canUseTeams();
    }

    public canCreateFolderInRoot(): boolean {
        return this.decoratee.canCreateFolderInRoot();
    }

    public permissionsIncludeNonInheritedPermissions(permissions: FolderPermission[]): boolean {
        return this.decoratee.permissionsIncludeNonInheritedPermissions(permissions);
    }

    public canAccessFolder(params: CanAccessFolderParams): Promise<boolean> {
        return this.decoratee.canAccessFolder(params);
    }

    public canAccessFolderContent(params: CanAccessFolderContentParams): Promise<boolean> {
        return this.decoratee.canAccessFolderContent(params);
    }

    public ensureCanAccessFolder(params: CanAccessFolderParams): Promise<void> {
        return this.decoratee.ensureCanAccessFolder(params);
    }

    public ensureCanAccessFolderContent(params: CanAccessFolderContentParams): Promise<void> {
        return this.decoratee.ensureCanAccessFolderContent(params);
    }

    public canManageFolderContent(flp: FolderLevelPermission): Promise<boolean> {
        return this.decoratee.canManageFolderContent(flp);
    }

    public canManageFolderStructure(flp: FolderLevelPermission): Promise<boolean> {
        return this.decoratee.canManageFolderStructure(flp);
    }

    public canManageFolderPermissions(flp: FolderLevelPermission): Promise<boolean> {
        return this.decoratee.canManageFolderPermissions(flp);
    }

    public getDefaultPermissions(permissions: FolderPermission[]): Promise<FolderPermission[]> {
        return this.decoratee.getDefaultPermissions(permissions);
    }

    public listFolderLevelPermissions(
        params: ListFlpsParams
    ): Promise<FolderPermissionsListItem[]> {
        return this.decoratee.listFolderLevelPermissions(params);
    }

    public getFolderLevelPermissions(id: string): Promise<FolderPermission[]> {
        return this.decoratee.getFolderLevelPermissions(id);
    }
}

export const disableFolderLevelPermissions = (container: Container) => {
    container.registerDecorator(
        FolderLevelPermissions.createDecorator({
            decorator: FolderLevelPermissionsNotInUse,
            dependencies: []
        })
    );
};
