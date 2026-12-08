import { createImplementation } from "@webiny/di";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { ListUserTeamsUseCase } from "@webiny/api-core/features/users/ListUserTeams/index.js";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/index.js";
import { CanAccessFolder } from "./useCases/index.js";
import { CanAccessFolderContent } from "./useCases/index.js";
import { type CanAccessFolderContentParams } from "./useCases/index.js";
import { type CanAccessFolderParams } from "./useCases/index.js";
import { CanCreateFolderInRoot } from "./useCases/index.js";
import { CheckNotInheritedPermissions } from "./useCases/index.js";
import { GetDefaultPermissions } from "./useCases/index.js";
import { GetDefaultPermissionsWithTeams } from "./useCases/index.js";
import { type IGetDefaultPermissions } from "./useCases/index.js";
import { FolderLevelPermissions as FolderLevelPermissionsAbstraction } from "./abstractions.js";
import { DefaultPermissionsMerger } from "./useCases/GetDefaultPermissions/DefaultPermissionsMerger.js";
import { expandTeamPermissions } from "./useCases/GetDefaultPermissions/GetDefaultPermissionsWithTeams.js";
import type { Team } from "@webiny/api-core/types/security.js";
import type { FolderLevelPermission } from "~/types.js";
import type { FolderPermission } from "~/types.js";
import type { ListFolderPermissionsParams } from "~/features/flp/FolderPermissionsRepository/abstractions.js";
import { ListFlpsUseCase } from "~/features/flp/ListFlps/index.js";
import { GetFlpUseCase } from "~/features/flp/GetFlp/index.js";

class FolderLevelPermissionsImpl implements FolderLevelPermissionsAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private featureFlags: FeatureFlags.Interface,
        private listUserTeamsUseCase: ListUserTeamsUseCase.Interface,
        private getFlpUseCase: GetFlpUseCase.Interface,
        private listFlpsUseCase: ListFlpsUseCase.Interface
    ) {}

    public canUseFolderLevelPermissions(enabled?: boolean): boolean {
        if (enabled === false) {
            return false;
        }

        const identity = this.identityContext.getIdentity();

        // FLPs only work with authenticated identities (logged-in users).
        if (identity.isAnonymous()) {
            return false;
        }

        // At the moment, we only want FLP to be used with identities of type "admin".
        // This temporarily addresses the issue of API keys not being able to access content, because
        // FLPs doesn't work with them. Once we start adding FLPs to API keys, we can remove this check.
        if (identity.type !== "admin") {
            return false;
        }

        return this.featureFlags
            .get()
            .isEnabled("advancedAccessControlLayer.folderLevelPermissions");
    }

    public canUseTeams(): boolean {
        return this.featureFlags.get().isEnabled("advancedAccessControlLayer.teams");
    }

    public canCreateFolderInRoot(): boolean {
        const canCreateFolderInRootUseCase = new CanCreateFolderInRoot();
        return canCreateFolderInRootUseCase.execute();
    }

    public permissionsIncludeNonInheritedPermissions(permissions: FolderPermission[]): boolean {
        const checkNotInheritedPermissionsUseCase = new CheckNotInheritedPermissions();
        return checkNotInheritedPermissionsUseCase.execute(permissions);
    }

    public async canAccessFolder(params: CanAccessFolderParams): Promise<boolean> {
        if (
            !this.canUseFolderLevelPermissions() ||
            !this.identityContext.isAuthorizationEnabled()
        ) {
            return true;
        }

        const canAccessFolderUseCase = new CanAccessFolder(this.identityContext);
        return await canAccessFolderUseCase.execute(params);
    }

    public async canAccessFolderContent(params: CanAccessFolderContentParams): Promise<boolean> {
        const canUseFlp = this.canUseFolderLevelPermissions();
        const authEnabled = this.identityContext.isAuthorizationEnabled();

        if (!canUseFlp || !authEnabled) {
            return true;
        }

        const canAccessFolderContentUseCase = new CanAccessFolderContent(this.identityContext);
        return await canAccessFolderContentUseCase.execute(params);
    }

    public async ensureCanAccessFolder(params: CanAccessFolderParams): Promise<void> {
        const result = await this.canAccessFolder(params);
        if (!result) {
            throw new NotAuthorizedError();
        }
    }

    public async ensureCanAccessFolderContent(params: CanAccessFolderContentParams): Promise<void> {
        const result = await this.canAccessFolderContent(params);
        if (!result) {
            throw new NotAuthorizedError();
        }
    }

    public async canManageFolderContent(flp: FolderLevelPermission): Promise<boolean> {
        if (
            !this.canUseFolderLevelPermissions() ||
            !this.identityContext.isAuthorizationEnabled()
        ) {
            return true;
        }

        return await this.canAccessFolderContent({ permissions: flp.permissions, rwd: "w" });
    }

    public async canManageFolderStructure(flp: FolderLevelPermission): Promise<boolean> {
        if (
            !this.canUseFolderLevelPermissions() ||
            !this.identityContext.isAuthorizationEnabled()
        ) {
            return true;
        }

        return await this.canAccessFolder({ permissions: flp.permissions, rwd: "w" });
    }

    public async canManageFolderPermissions(flp: FolderLevelPermission): Promise<boolean> {
        if (!this.canUseFolderLevelPermissions()) {
            return false;
        }

        if (!this.identityContext.isAuthorizationEnabled()) {
            return true;
        }

        return await this.canAccessFolder({
            permissions: flp.permissions,
            rwd: "w",
            managePermissions: true
        });
    }

    // With teams enabled, every call loads the current user's teams through `ListUserTeamsUseCase`
    // (an admin user read plus a team list). Nothing caches them between calls.
    public getDefaultPermissions(permissions: FolderPermission[]): Promise<FolderPermission[]> {
        return this.createDefaultPermissions().execute(permissions);
    }

    public async getDefaultPermissionsBatch(
        permissionsList: FolderPermission[][]
    ): Promise<FolderPermission[][]> {
        if (permissionsList.length === 0) {
            return [];
        }
        const identity = this.identityContext.getIdentity();
        const identityPermissions = await this.identityContext.listPermissions();

        let identityTeams: Team[] = [];
        if (this.canUseTeams()) {
            const result = await this.listUserTeamsUseCase.execute(identity.id);
            identityTeams = result.isOk() ? result.value : [];
        }

        // The same steps as getDefaultPermissions(), with the lookups done once.
        return permissionsList.map(permissions =>
            DefaultPermissionsMerger.merge(
                identity,
                identityPermissions,
                this.canUseTeams()
                    ? expandTeamPermissions(identity, identityTeams, permissions)
                    : permissions
            )
        );
    }

    public async listFolderLevelPermissions(params: ListFolderPermissionsParams): Promise<
        Array<{
            id: string;
            permissions: FolderPermission[];
        }>
    > {
        const flps = await this.listFlpsUseCase.execute(params);

        // One instance for every listed record: with teams enabled, the user's teams are loaded
        // once per call, not once per record.
        const defaultPermissions = this.createDefaultPermissions();
        return Promise.all(
            flps.map(async flp => ({
                id: flp.id,
                permissions: await defaultPermissions.execute(flp.permissions)
            }))
        );
    }

    private createDefaultPermissions(): IGetDefaultPermissions {
        const getDefaultPermissionsUseCase = new GetDefaultPermissions(this.identityContext);
        if (!this.canUseTeams()) {
            return getDefaultPermissionsUseCase;
        }
        return new GetDefaultPermissionsWithTeams(
            this.identityContext,
            this.listUserTeamsUseCase,
            getDefaultPermissionsUseCase
        );
    }

    public async getFolderLevelPermissions(id: string): Promise<FolderPermission[]> {
        const flp = await this.getFlpUseCase.execute(id);
        return await this.getDefaultPermissions(flp?.permissions ?? []);
    }
}

export const FolderLevelPermissions = createImplementation({
    abstraction: FolderLevelPermissionsAbstraction,
    implementation: FolderLevelPermissionsImpl,
    dependencies: [
        IdentityContext,
        FeatureFlags,
        ListUserTeamsUseCase,
        GetFlpUseCase,
        ListFlpsUseCase
    ]
});
