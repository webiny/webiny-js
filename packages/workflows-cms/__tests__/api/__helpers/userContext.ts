import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import { createTestContext } from "./testContext.js";

export interface UserContextParams {
    identity?: IdentityData | null;
    permissions?: SecurityPermission[];
    permissionsByIdentity?: Record<string, SecurityPermission[]>;
    legacyPlugins?: unknown[];
}

export const createUserContext = (params: UserContextParams = {}): Promise<CmsContext> => {
    return createTestContext({
        withWorkflow: false,
        identity: params.identity,
        permissions: params.permissions,
        permissionsByIdentity: params.permissionsByIdentity,
        legacyPlugins: params.legacyPlugins,
        fakeTeams: true,
        fakeFolderLevelPermissions: true
    });
};
