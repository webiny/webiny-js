import type { Container } from "@webiny/di";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { DecryptedWcpProjectLicense } from "@webiny/wcp/types.js";
import { ListUserTeamsUseCase } from "@webiny/api-core/features/users/ListUserTeams/index.js";
import { createContextHandler } from "~tests/api/__handler/context.js";
import { FakeFolderLevelPermissions } from "./FakeFolderLevelPermissions.js";
import { FakeListUserTeams } from "./FakeListUserTeams.js";
import { TEST_TEAMS } from "./testContext.js";
import { FakeGetFlp } from "./FakeGetFlp.js";

export interface GraphQLClientParams {
    identity?: IdentityData | null;
    permissions?: SecurityPermission[];
    permissionsByIdentity?: Record<string, SecurityPermission[]>;
    testProjectLicense?: DecryptedWcpProjectLicense;
    legacyPlugins?: unknown[];
}

export interface GraphQLResponseError {
    message: string;
}

export interface GraphQLResponseBody {
    data: any;
    errors?: GraphQLResponseError[];
}

export type GraphQLClient = (
    query: string,
    variables?: Record<string, unknown>
) => Promise<GraphQLResponseBody>;

export const createGraphQLClient = (params: GraphQLClientParams = {}): GraphQLClient => {
    const { invoke } = createContextHandler({
        identity: params.identity,
        permissions: params.permissions,
        permissionsByIdentity: params.permissionsByIdentity,
        testProjectLicense: params.testProjectLicense,
        legacyPlugins: [
            (container: Container) => {
                container.registerInstance(ListUserTeamsUseCase, new FakeListUserTeams(TEST_TEAMS));
                container.register(FakeFolderLevelPermissions);
                container.register(FakeGetFlp);
            },
            ...(params.legacyPlugins ?? [])
        ]
    });
    return async (query, variables) => {
        const [body] = await invoke({ body: { query, variables } });
        return body as GraphQLResponseBody;
    };
};
