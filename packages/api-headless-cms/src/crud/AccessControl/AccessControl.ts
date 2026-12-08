import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryPermission } from "~/types/index.js";
import type { CmsGroup } from "~/types/index.js";
import type { CmsGroupPermission } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import type { CmsModelPermission } from "~/types/index.js";
import type { SecurityIdentity } from "@webiny/api-core/types/security.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { filterPermissionsByName } from "@webiny/api-core/features/security/utils/filterPermissionsByName.js";
import { NotAuthorizedError } from "~/utils/errors.js";
import type { IModelAccessGuard } from "~/features/contentModel/ModelAccessGuard/abstractions.js";
import type { IModelAccessGuardParams } from "~/features/contentModel/ModelAccessGuard/abstractions.js";

export interface AccessControlParams {
    getIdentity: () => Promise<SecurityIdentity>;
    getGroupsPermissions: () => Promise<CmsGroupPermission[]>;
    getModelsPermissions: () => Promise<CmsModelPermission[]>;
    getEntriesPermissions: () => Promise<CmsEntryPermission[]>;
    listAllGroups: () => Promise<CmsGroup[]>;
    /**
     * Additional access rules for specific models. See `ModelAccessGuard`.
     */
    getModelAccessGuards?: () => IModelAccessGuard[];
}

export interface AccessControlFromPermissionsParams {
    identity: SecurityIdentity;
    permissions: SecurityPermission[];
    listAllGroups: () => Promise<CmsGroup[]>;
}

interface GetGroupsAccessControlListParams {
    group?: CmsGroup;
}

interface CanAccessGroupParams extends GetGroupsAccessControlListParams {
    rwd?: string;
}

interface GetModelsAccessControlListParams {
    model?: CmsModel;
}

interface CanAccessModelParams extends GetModelsAccessControlListParams {
    rwd?: string;
}

interface GetEntriesAccessControlListParams {
    model: Pick<CmsModel, "modelId" | "createdBy" | "group" | "authorization">;
    entry?: Pick<CmsEntry, "entryId" | "createdBy">;
}

export interface CanAccessEntryParams extends GetEntriesAccessControlListParams {
    rwd?: string;
    pw?: string;
}

interface AccessControlEntry {
    rwd: string;
    canAccessNonOwned: boolean;
    canAccessOnlyOwned: boolean;
}

type AccessControlList = AccessControlEntry[];

interface EntriesAccessControlEntry extends AccessControlEntry {
    pw?: string;
}

type EntriesAccessControlList = EntriesAccessControlEntry[];

interface IModelAuthorizationDisabledParams {
    model: Pick<CmsModel, "authorization">;
}

export class AccessControl {
    private getIdentity: AccessControlParams["getIdentity"];
    private getGroupsPermissions: AccessControlParams["getGroupsPermissions"];
    private getModelsPermissions: AccessControlParams["getModelsPermissions"];
    private getEntriesPermissions: AccessControlParams["getEntriesPermissions"];
    private listAllGroupsCallback: AccessControlParams["listAllGroups"];
    private getModelAccessGuards: NonNullable<AccessControlParams["getModelAccessGuards"]>;

    private fullAccessPermissions: string[];
    private allGroups: null | Promise<CmsGroup[]>;

    constructor({
        getIdentity,
        getGroupsPermissions,
        getModelsPermissions,
        getEntriesPermissions,
        listAllGroups,
        getModelAccessGuards
    }: AccessControlParams) {
        this.getIdentity = getIdentity;
        this.getGroupsPermissions = getGroupsPermissions;
        this.getModelsPermissions = getModelsPermissions;
        this.getEntriesPermissions = getEntriesPermissions;
        this.fullAccessPermissions = ["*", "cms.*"];
        this.listAllGroupsCallback = listAllGroups;
        this.getModelAccessGuards = getModelAccessGuards ?? (() => []);
        this.allGroups = null;
    }

    /**
     * Access control for an identity whose permissions are already known, for example another
     * user's, built from that user's roles. Model access guards are not applied: they check the
     * identity of the current request.
     */
    static fromPermissions(params: AccessControlFromPermissionsParams) {
        const { identity, permissions, listAllGroups } = params;

        return new AccessControl({
            getIdentity: async () => identity,
            getGroupsPermissions: async () => {
                return filterPermissionsByName(permissions, "cms.contentModelGroup");
            },
            getModelsPermissions: async () => {
                return filterPermissionsByName(permissions, "cms.contentModel");
            },
            getEntriesPermissions: async () => {
                return filterPermissionsByName(permissions, "cms.contentEntry");
            },
            listAllGroups
        });
    }

    /**
     * Groups-related methods below. 👇
     * - canAccessGroup
     * - ensureCanAccessGroup
     * - canAccessNonOwnedGroups
     * - canAccessOnlyOwnedGroups
     * - getGroupsAccessControlList
     * - hasFullAccessToGroups
     */

    async canAccessGroup(params: CanAccessGroupParams = {}) {
        const acl = await this.getGroupsAccessControlList(params);

        const canRead = acl.find(ace => ace.rwd?.includes("r"));
        if (!canRead) {
            return false;
        }

        const { rwd } = params;
        if (rwd) {
            const hasRwd = acl.find(ace => ace.rwd.includes(rwd));
            if (!hasRwd) {
                return false;
            }
        }

        return true;
    }

    private async canAccessNonOwnedGroups(params: GetGroupsAccessControlListParams) {
        const acl = await this.getGroupsAccessControlList(params);
        return acl.some(ace => ace.canAccessNonOwned);
    }

    private async canAccessOnlyOwnedGroups(params: GetGroupsAccessControlListParams) {
        const canAccessNonOwned = await this.canAccessNonOwnedGroups(params);
        return !canAccessNonOwned;
    }

    private async getGroupsAccessControlList(
        params: GetGroupsAccessControlListParams
    ): Promise<AccessControlList> {
        if (await this.hasFullAccessToGroups()) {
            return [{ rwd: "rwd", canAccessNonOwned: true, canAccessOnlyOwned: false }];
        }

        const groupsPermissionsList = await this.getGroupsPermissions();
        const acl: AccessControlList = [];

        for (const groupsPermissions of groupsPermissionsList) {
            if (groupsPermissions.own) {
                if ("group" in params) {
                    const modelGroupCreatedBy = params.group?.createdBy;
                    if (!modelGroupCreatedBy) {
                        continue;
                    }

                    const identity = await this.getIdentity();

                    if (modelGroupCreatedBy.id !== identity.id) {
                        continue;
                    }
                }

                acl.push({
                    rwd: "rwd",
                    canAccessNonOwned: false,
                    canAccessOnlyOwned: true
                });
            }

            if (groupsPermissions.groups) {
                if ("group" in params) {
                    const { group } = params;
                    if (!group) {
                        continue;
                    }

                    const { groups } = groupsPermissions;
                    if (!Array.isArray(groups)) {
                        continue;
                    }

                    if (!groups.includes(group.id)) {
                        continue;
                    }
                }
            }

            acl.push({
                rwd: groupsPermissions.rwd as string,
                canAccessNonOwned: true,
                canAccessOnlyOwned: false
            });
        }

        return acl;
    }

    private async hasFullAccessToGroups() {
        const permissions = await this.getGroupsPermissions();
        return permissions.some(p => this.fullAccessPermissions.filter(Boolean).includes(p.name));
    }

    /**
     * Models-related methods below. 👇
     * - canAccessModel
     * - ensureCanAccessModel
     * - canAccessNonOwnedModels
     * - canAccessOnlyOwnedModels
     * - getModelsAccessControlList
     * - hasFullAccessToModels
     */

    async canAccessModel(params: CanAccessModelParams) {
        if (params.model) {
            const passes = await this.passesModelAccessGuards(params.model, { rwd: params.rwd });
            if (!passes) {
                return false;
            }
        }

        const acl = await this.getModelsAccessControlList(params);

        const canRead = acl.find(ace => ace.rwd.includes("r"));
        if (!canRead) {
            return false;
        }

        const { rwd } = params;
        if (rwd) {
            const hasRwd = acl.find(ace => ace.rwd.includes(rwd));
            if (!hasRwd) {
                return false;
            }
        }

        return true;
    }

    /**
     * Every guard that handles the model must allow access.
     */
    private async passesModelAccessGuards(
        model: Pick<CmsModel, "modelId">,
        params: IModelAccessGuardParams
    ): Promise<boolean> {
        const guards = this.getModelAccessGuards().filter(guard => guard.canHandle(model));
        for (const guard of guards) {
            if (!(await guard.canAccess(params))) {
                return false;
            }
        }
        return true;
    }

    private async ensureCanAccessModel(params: CanAccessModelParams = {}) {
        const canAccess = await this.canAccessModel(params);
        if (canAccess) {
            return;
        }

        if ("model" in params) {
            let modelName = "(could not determine name)";
            if (params.model?.name) {
                modelName = `"${params.model.name}"`;
            }

            throw new NotAuthorizedError(`Not allowed to access content model ${modelName}.`);
        }

        throw new NotAuthorizedError(`Not allowed to access content models.`);
    }

    private async canAccessNonOwnedModels(params: GetModelsAccessControlListParams) {
        const acl = await this.getModelsAccessControlList(params);
        return acl.some(ace => ace.canAccessNonOwned);
    }

    private async canAccessOnlyOwnedModels(params: GetModelsAccessControlListParams) {
        const canAccessNonOwned = await this.canAccessNonOwnedModels(params);
        return !canAccessNonOwned;
    }

    private async getModelsAccessControlList(
        params: GetModelsAccessControlListParams
    ): Promise<AccessControlList> {
        if (await this.hasFullAccessToModels(params)) {
            return [{ rwd: "rwd", canAccessNonOwned: true, canAccessOnlyOwned: false }];
        }

        const groupsPermissionsList = await this.getGroupsPermissions();
        const acl: AccessControlList = [];

        for (let i = 0; i < groupsPermissionsList.length; i++) {
            const groupsPermissions = groupsPermissionsList[i];

            const modelsPermissionsList = await this.getModelsPermissions();
            const relatedModelPermissions = modelsPermissionsList.find(
                permissions => permissions._src === groupsPermissions._src
            );

            if (!relatedModelPermissions) {
                continue;
            }

            if (groupsPermissions.own) {
                if ("model" in params) {
                    const { model } = params;
                    if (!model) {
                        continue;
                    }

                    const group = await this.getGroup(model.group);
                    if (!group) {
                        continue;
                    }

                    const modelGroupCreatedBy = group.createdBy;
                    if (!modelGroupCreatedBy) {
                        continue;
                    }

                    const identity = await this.getIdentity();
                    if (modelGroupCreatedBy.id !== identity.id) {
                        continue;
                    }
                }

                acl.push({
                    rwd: "rwd",
                    canAccessNonOwned: false,
                    canAccessOnlyOwned: true
                });

                continue;
            }

            if (groupsPermissions.groups) {
                if ("model" in params) {
                    const { model } = params;
                    if (!model) {
                        continue;
                    }

                    if (!Array.isArray(groupsPermissions.groups)) {
                        continue;
                    }

                    if (!groupsPermissions.groups.includes(model.group)) {
                        continue;
                    }
                }
            }

            const fullAccess =
                !relatedModelPermissions.rwd &&
                !relatedModelPermissions.own &&
                !relatedModelPermissions.models;

            if (fullAccess) {
                acl.push({
                    rwd: "rwd",
                    canAccessNonOwned: true,
                    canAccessOnlyOwned: false
                });

                continue;
            }

            if (relatedModelPermissions.own) {
                if ("model" in params) {
                    if (!params.model) {
                        continue;
                    }

                    const modelCreatedBy = params.model.createdBy;
                    if (!modelCreatedBy) {
                        continue;
                    }

                    const identity = await this.getIdentity();
                    if (modelCreatedBy.id !== identity.id) {
                        continue;
                    }
                }

                acl.push({
                    rwd: "rwd",
                    canAccessNonOwned: false,
                    canAccessOnlyOwned: true
                });

                continue;
            }

            if (relatedModelPermissions.models) {
                const { models } = relatedModelPermissions;
                if ("model" in params) {
                    if (!params.model) {
                        continue;
                    }

                    if (!Array.isArray(models)) {
                        continue;
                    }

                    if (!models.includes(params.model.modelId)) {
                        continue;
                    }
                }
            }

            acl.push({
                rwd: relatedModelPermissions.rwd as string,
                canAccessNonOwned: true,
                canAccessOnlyOwned: false
            });
        }

        return acl;
    }

    private async hasFullAccessToModels(params: GetModelsAccessControlListParams) {
        const { model } = params;
        if (model) {
            if (this.modelAuthorizationDisabled({ model })) {
                return true;
            }
        }

        const permissions = await this.getModelsPermissions();
        return permissions.some(p => this.fullAccessPermissions.filter(Boolean).includes(p.name));
    }

    /**
     * Entries-related methods below. 👇
     * - canAccessEntry
     * - ensureCanAccessEntry
     * - canAccessNonOwnedEntries
     * - canAccessOnlyOwnedEntries
     * - getEntriesAccessControlList
     * - hasFullAccessToEntries
     */

    async canAccessEntry(params: CanAccessEntryParams) {
        const passes = await this.passesModelAccessGuards(params.model, {
            rwd: params.rwd,
            pw: params.pw
        });
        if (!passes) {
            return false;
        }

        const acl = await this.getEntriesAccessControlList(params);

        const canRead = acl.find(ace => ace.rwd.includes("r"));
        if (!canRead) {
            return false;
        }

        const { rwd } = params;
        if (rwd) {
            const hasRwd = acl.find(ace => ace.rwd.includes(rwd));
            if (!hasRwd) {
                return false;
            }
        }

        const { pw } = params;
        if (pw) {
            const hasPw = acl.find(ace => ace.pw?.includes(pw));
            if (!hasPw) {
                return false;
            }
        }

        return true;
    }

    private async ensureCanAccessEntry(params: CanAccessEntryParams) {
        const canAccess = await this.canAccessEntry(params);
        if (!canAccess) {
            if (params.entry) {
                throw new NotAuthorizedError(
                    `Not allowed to access entry "${params.entry.entryId}".`
                );
            }

            throw new NotAuthorizedError(
                `Not allowed to access "${params.model.modelId}" entries.`
            );
        }
    }

    private async canAccessNonOwnedEntries(params: GetEntriesAccessControlListParams) {
        const acl = await this.getEntriesAccessControlList(params);
        return acl.some(ace => ace.canAccessNonOwned);
    }

    async canAccessOnlyOwnedEntries(params: GetEntriesAccessControlListParams) {
        const canAccessNonOwned = await this.canAccessNonOwnedEntries(params);
        return !canAccessNonOwned;
    }

    /**
     * Security: whether the identity can write entries it does not own. Used to decide whether
     * ownership-related meta fields (createdBy, ...) may be set from input.
     */
    async canWriteNonOwnedEntries(params: GetEntriesAccessControlListParams) {
        const acl = await this.getEntriesAccessControlList(params);
        return acl.some(ace => ace.canAccessNonOwned && ace.rwd?.includes("w"));
    }

    private async getEntriesAccessControlList(
        params: GetEntriesAccessControlListParams
    ): Promise<EntriesAccessControlList> {
        if (await this.hasFullAccessToEntries(params)) {
            return [{ rwd: "rwd", pw: "pu", canAccessNonOwned: true, canAccessOnlyOwned: false }];
        }

        // We need a map of groups slugs to ids, to perform checks on models
        const { model } = params;
        const groupsPermissionsList = await this.getGroupsPermissions();
        const acl: EntriesAccessControlList = [];

        for (let i = 0; i < groupsPermissionsList.length; i++) {
            const groupPermissions = groupsPermissionsList[i];

            const modelsPermissionsList = await this.getModelsPermissions();
            const relatedModelsPermissions = modelsPermissionsList.find(
                permissions => permissions._src === groupPermissions._src
            );

            if (!relatedModelsPermissions) {
                continue;
            }

            const entriesPermissionsList = await this.getEntriesPermissions();
            const relatedEntriesPermissions = entriesPermissionsList.find(
                permissions => permissions._src === groupPermissions._src
            );

            if (!relatedEntriesPermissions) {
                continue;
            }

            if (groupPermissions.own) {
                const group = await this.getGroup(model.group);
                if (!group) {
                    continue;
                }

                const groupCreatedBy = group.createdBy;
                if (!groupCreatedBy) {
                    continue;
                }

                const identity = await this.getIdentity();
                if (groupCreatedBy.id !== identity.id) {
                    continue;
                }

                acl.push({
                    rwd: "rwd",
                    canAccessNonOwned: false,
                    canAccessOnlyOwned: true,
                    pw: relatedEntriesPermissions.pw
                });

                continue;
            }

            if (groupPermissions.groups) {
                const { groups } = groupPermissions;

                if (!Array.isArray(groups)) {
                    continue;
                }

                if (!groups.includes(model.group)) {
                    continue;
                }
            }

            if (relatedModelsPermissions.own) {
                const modelCreatedBy = model.createdBy;
                if (!modelCreatedBy) {
                    continue;
                }

                const identity = await this.getIdentity();
                if (modelCreatedBy.id !== identity.id) {
                    continue;
                }

                acl.push({
                    rwd: "rwd",
                    canAccessNonOwned: false,
                    canAccessOnlyOwned: true,
                    pw: relatedEntriesPermissions.pw
                });
            }

            if (relatedModelsPermissions.models) {
                if (!Array.isArray(relatedModelsPermissions.models)) {
                    continue;
                }

                if (!relatedModelsPermissions.models.includes(model.modelId)) {
                    continue;
                }
            }

            const fullAccess =
                !relatedEntriesPermissions.rwd &&
                !relatedEntriesPermissions.own &&
                !relatedEntriesPermissions.models;

            if (fullAccess) {
                acl.push({
                    rwd: "rwd",
                    canAccessNonOwned: false,
                    canAccessOnlyOwned: true,
                    pw: "pu"
                });

                continue;
            }

            if (relatedEntriesPermissions.own) {
                if ("entry" in params) {
                    const entryCreatedBy = params.entry?.createdBy;
                    if (!entryCreatedBy) {
                        continue;
                    }

                    const identity = await this.getIdentity();
                    if (entryCreatedBy.id !== identity.id) {
                        continue;
                    }
                }

                acl.push({
                    rwd: relatedEntriesPermissions.rwd,
                    canAccessNonOwned: false,
                    canAccessOnlyOwned: true,
                    pw: relatedEntriesPermissions.pw
                });

                continue;
            }

            acl.push({
                rwd: relatedEntriesPermissions.rwd,
                canAccessNonOwned: true,
                canAccessOnlyOwned: false,
                pw: relatedEntriesPermissions.pw
            });
        }

        return acl;
    }

    private async hasFullAccessToEntries(params: GetEntriesAccessControlListParams) {
        if (this.modelAuthorizationDisabled(params)) {
            return true;
        }

        const permissions = await this.getEntriesPermissions();
        return permissions.some(p => this.fullAccessPermissions.filter(Boolean).includes(p.name));
    }

    private modelAuthorizationDisabled(params: IModelAuthorizationDisabledParams) {
        if ("authorization" in params.model) {
            const { authorization } = params.model;
            if (typeof authorization === "boolean") {
                return authorization === false;
            }

            return authorization?.permissions === false;
        }

        return false;
    }

    private async listAllGroups(): Promise<CmsGroup[]> {
        if (this.allGroups === null) {
            this.allGroups = this.listAllGroupsCallback();
        }

        return this.allGroups;
    }

    private async getGroup(slug: string): Promise<CmsGroup | undefined> {
        const groups = await this.listAllGroups();
        return groups.find(group => group.slug === slug);
    }
}
