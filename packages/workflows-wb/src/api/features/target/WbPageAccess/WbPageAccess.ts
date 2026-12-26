import { WbPermissions } from "@webiny/api-website-builder/features/permissions/abstractions.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FolderLevelPermissions } from "@webiny/api-aco/features/flp/FolderLevelPermissions/index.js";
import { ROOT_FOLDER } from "@webiny/api-website-builder/constants.js";
import type { FolderReadRule } from "@webiny/workflows/api/features/identity/FolderReadRule.js";
import type { WbPageTarget } from "../WbPageTargetReader/abstractions.js";
import { WbPageAccess as Abstraction } from "./abstractions.js";

class WbPageAccessImpl implements Abstraction.Interface {
    public constructor(
        private permissions: WbPermissions.Interface,
        private identityContext: IdentityContext.Interface,
        private folderLevelPermissions: FolderLevelPermissions.Interface
    ) {}

    public canWriteAnyPage(): Promise<boolean> {
        return this.permissions.canEdit("page");
    }

    public canDeleteAnyPage(): Promise<boolean> {
        const identity = this.identityContext.getIdentity();
        return this.permissions.canDelete("page", { createdBy: { id: identity.id } });
    }

    public async canRead(target: WbPageTarget, folderRule?: FolderReadRule): Promise<boolean> {
        if (!(await this.permissions.canRead("page"))) {
            return false;
        }
        if (!(await this.permissions.canAccess("page", target.page))) {
            return false;
        }
        if (!this.folderLevelPermissions.canUseFolderLevelPermissions()) {
            return true;
        }
        const folderId = target.page.location.folderId;
        if (!folderId || folderId === ROOT_FOLDER) {
            return true;
        }
        if (folderRule) {
            return folderRule.canReadFolder(folderId);
        }
        const permissions = await this.folderLevelPermissions.getFolderLevelPermissions(folderId);
        return this.folderLevelPermissions.canAccessFolderContent({ permissions, rwd: "r" });
    }

    public async canReadInFolder(
        folderId: string | null,
        folderRule?: FolderReadRule
    ): Promise<boolean> {
        if (!(await this.permissions.canRead("page"))) {
            return false;
        }
        if (!this.folderLevelPermissions.canUseFolderLevelPermissions()) {
            return true;
        }
        if (!folderId || folderId === ROOT_FOLDER) {
            return true;
        }
        if (folderRule) {
            return folderRule.canReadFolder(folderId);
        }
        const permissions = await this.folderLevelPermissions.getFolderLevelPermissions(folderId);
        return this.folderLevelPermissions.canAccessFolderContent({ permissions, rwd: "r" });
    }

    public async canWrite(target: WbPageTarget): Promise<boolean> {
        if (!(await this.permissions.canRead("page"))) {
            return false;
        }
        if (!(await this.permissions.canAccess("page", target.page))) {
            return false;
        }
        if (!(await this.permissions.canEdit("page", target.page))) {
            return false;
        }
        if (!this.folderLevelPermissions.canUseFolderLevelPermissions()) {
            return true;
        }
        const folderId = target.page.location.folderId;
        if (!folderId || folderId === ROOT_FOLDER) {
            return true;
        }
        const permissions = await this.folderLevelPermissions.getFolderLevelPermissions(folderId);
        return this.folderLevelPermissions.canAccessFolderContent({ permissions, rwd: "w" });
    }

    public async canDelete(target: WbPageTarget): Promise<boolean> {
        if (!(await this.permissions.canRead("page"))) {
            return false;
        }
        if (!(await this.permissions.canAccess("page", target.page))) {
            return false;
        }
        if (!(await this.permissions.canDelete("page", target.page))) {
            return false;
        }
        if (!this.folderLevelPermissions.canUseFolderLevelPermissions()) {
            return true;
        }
        const folderId = target.page.location.folderId;
        if (!folderId || folderId === ROOT_FOLDER) {
            return true;
        }
        const permissions = await this.folderLevelPermissions.getFolderLevelPermissions(folderId);
        return this.folderLevelPermissions.canAccessFolderContent({ permissions, rwd: "d" });
    }
}

export const WbPageAccess = Abstraction.createImplementation({
    implementation: WbPageAccessImpl,
    dependencies: [WbPermissions, IdentityContext, FolderLevelPermissions]
});
