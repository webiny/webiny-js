import type { Container } from "@webiny/di";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { DecryptedWcpProjectLicense } from "@webiny/wcp/types.js";
import { ListUserTeamsUseCase } from "@webiny/api-core/features/users/ListUserTeams/index.js";
import { createContextHandler } from "./handler.js";
import { FakeFolderLevelPermissions } from "./FakeFolderLevelPermissions.js";
import { FakeListUserTeams } from "./FakeListUserTeams.js";
import { OTHER_REVIEWER } from "./identities.js";
import { REVIEW_TEAM } from "./identities.js";
import { REVIEWER } from "./identities.js";
import { FakeGetFlp } from "./FakeGetFlp.js";

const TEAMS: Record<string, string[]> = {
    [REVIEWER.id]: [REVIEW_TEAM],
    [OTHER_REVIEWER.id]: [REVIEW_TEAM]
};

export interface UserContextParams {
    identity?: IdentityData | null;
    permissions?: SecurityPermission[];
    permissionsByIdentity?: Record<string, SecurityPermission[]>;
    permissionsByTeam?: Record<string, SecurityPermission[]>;
    legacyPlugins?: unknown[];
    testProjectLicense?: DecryptedWcpProjectLicense;
}

export const createUserHandler = (params: UserContextParams = {}) => {
    return createContextHandler({
        identity: params.identity,
        permissions: params.permissions,
        permissionsByIdentity: params.permissionsByIdentity,
        permissionsByTeam: params.permissionsByTeam,
        testProjectLicense: params.testProjectLicense,
        legacyPlugins: [
            (container: Container) => {
                container.registerInstance(ListUserTeamsUseCase, new FakeListUserTeams(TEAMS));
                container.register(FakeFolderLevelPermissions);
                container.register(FakeGetFlp);
            },
            ...(params.legacyPlugins ?? [])
        ]
    });
};

export const createUserContext = async (params: UserContextParams = {}): Promise<CmsContext> => {
    return (await createUserHandler(params).context()) as CmsContext;
};
