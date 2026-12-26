import { Result } from "@webiny/feature/api";
import { ConnectionsNotAuthorizedError } from "~/api/domain/errors.js";
import { ConsentingUser } from "~/api/features/consent/abstractions.js";
import { ListGrantsUseCase } from "~/api/features/grants/listGrants/index.js";
import { OAuthPermissions } from "~/api/features/permissions/abstractions.js";
import { ListGrantsLastUseUseCase } from "~/api/features/refreshTokens/listGrantsLastUse/index.js";
import { ConnectionsRepository } from "./abstractions.js";
import { ListTenantConnectionsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListTenantConnectionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private permissions: OAuthPermissions.Interface,
        private listGrants: ListGrantsUseCase.Interface,
        private listLastUses: ListGrantsLastUseUseCase.Interface,
        private connections: ConnectionsRepository.Interface
    ) {}

    async execute() {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }
        if (!(await this.permissions.canRead("connection"))) {
            return Result.fail(new ConnectionsNotAuthorizedError());
        }

        const grants = await this.listGrants.execute({ tenant: user.value.tenant.id });
        if (grants.isFail()) {
            return Result.fail(grants.error);
        }
        const lastUses = await this.listLastUses.execute(grants.value.map(grant => grant.id));
        if (lastUses.isFail()) {
            return Result.fail(lastUses.error);
        }
        return this.connections.describe(grants.value, lastUses.value);
    }
}

export const ListTenantConnectionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListTenantConnectionsUseCaseImpl,
    dependencies: [
        ConsentingUser,
        OAuthPermissions,
        ListGrantsUseCase,
        ListGrantsLastUseUseCase,
        ConnectionsRepository
    ]
});
