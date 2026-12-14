import { Result } from "@webiny/feature/api";
import { ConnectionNotFoundError } from "~/api/domain/errors.js";
import { ConnectionsNotAuthorizedError } from "~/api/domain/errors.js";
import { ConsentingUser } from "~/api/features/consent/abstractions.js";
import { GetGrantUseCase } from "~/api/features/grants/getGrant/index.js";
import { OAuthPermissions } from "~/api/features/permissions/abstractions.js";
import { GrantTenantRemover } from "~/api/features/revocation/abstractions.js";
import { RevokeTenantConnectionUseCase as UseCaseAbstraction } from "./abstractions.js";

class RevokeTenantConnectionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private permissions: OAuthPermissions.Interface,
        private getGrant: GetGrantUseCase.Interface,
        private remover: GrantTenantRemover.Interface
    ) {}

    async execute(id: string) {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }
        if (!(await this.permissions.canDelete("connection"))) {
            return Result.fail(new ConnectionsNotAuthorizedError());
        }

        const grant = await this.getGrant.execute(id);
        if (grant.isFail()) {
            return Result.fail(grant.error);
        }

        // A connection that doesn't cover this tenant isn't this tenant's to revoke.
        const tenantId = user.value.tenant.id;
        const found = grant.value;
        if (!found?.isUsable(Date.now()) || !found.covers(tenantId)) {
            return Result.fail(new ConnectionNotFoundError(id));
        }

        const removed = await this.remover.remove(found, tenantId, "admin");
        if (removed.isFail()) {
            return Result.fail(removed.error);
        }
        return Result.ok({ id: found.id, result: removed.value });
    }
}

export const RevokeTenantConnectionUseCase = UseCaseAbstraction.createImplementation({
    implementation: RevokeTenantConnectionUseCaseImpl,
    dependencies: [ConsentingUser, OAuthPermissions, GetGrantUseCase, GrantTenantRemover]
});
