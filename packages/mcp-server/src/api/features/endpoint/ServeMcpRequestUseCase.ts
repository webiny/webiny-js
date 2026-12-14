import { Result } from "@webiny/feature/api";
import { CoveredTenantsRepository } from "@webiny/oauth/api/index.js";
import { InvalidAccessTokenError } from "@webiny/oauth/api/index.js";
import { ResolveAccessTokenGrantUseCase } from "@webiny/oauth/api/index.js";
import { MCP_RESOURCE_PATH } from "~/api/domain/constants.js";
import { McpChallenge } from "~/api/domain/McpChallenge.js";
import { McpConnection } from "~/api/domain/McpConnection.js";
import { McpUnauthorizedError } from "~/api/domain/errors.js";
import type { McpResource } from "~/api/domain/McpResource.js";
import { McpCallScope } from "~/api/features/callScope/abstractions.js";
import { McpProtocolServer } from "~/api/features/protocol/abstractions.js";
import { McpResourceLocator } from "~/api/features/resource/abstractions.js";
import { ServeMcpRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

const unauthorized = (resource: McpResource, description: string) => {
    return Result.fail(new McpUnauthorizedError(McpChallenge.invalidToken(resource, description)));
};

class ServeMcpRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private resources: McpResourceLocator.Interface,
        private resolveGrant: ResolveAccessTokenGrantUseCase.Interface,
        private coveredTenants: CoveredTenantsRepository.Interface,
        private callScope: McpCallScope.Interface
    ) {}

    async execute(params: UseCaseAbstraction.Params) {
        const located = await this.resources.locate({ headers: params.headers });
        if (located.isFail()) {
            return Result.fail(located.error);
        }

        const resource = located.value;
        const token = params.token;
        if (!token) {
            return Result.fail(new McpUnauthorizedError(McpChallenge.missingToken(resource)));
        }

        const grant = await this.resolveGrant.execute({ token, resource: MCP_RESOURCE_PATH });
        if (grant.isFail()) {
            if (grant.error instanceof InvalidAccessTokenError) {
                return unauthorized(resource, grant.error.message);
            }
            return Result.fail(grant.error);
        }

        const tenants = await this.coveredTenants.list(grant.value);
        if (tenants.isFail()) {
            return Result.fail(tenants.error);
        }

        const connection = McpConnection.create(grant.value, tenants.value);
        const webRequest = params.request.toWebRequest(resource.toString());

        /*
         * The protocol itself (`initialize`, `ping`, `tools/list`) runs in the first tenant the user
         * can still use; each tool call then runs in the tenant it names.
         */
        for (const tenant of connection.tenants) {
            const served = await this.callScope.run(connection, tenant, scope => {
                return scope.resolve(McpProtocolServer).handle(webRequest, connection);
            });
            if (served.isOk()) {
                return Result.ok(served.value);
            }
        }

        return unauthorized(
            resource,
            "The user who connected you can no longer use any tenant this connection covers. Connect again."
        );
    }
}

export const ServeMcpRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: ServeMcpRequestUseCaseImpl,
    dependencies: [
        McpResourceLocator,
        ResolveAccessTokenGrantUseCase,
        CoveredTenantsRepository,
        McpCallScope
    ]
});
