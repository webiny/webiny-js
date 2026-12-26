import { Result } from "@webiny/feature/api";
import { ConnectionNotFoundError } from "~/api/domain/errors.js";
import { ConsentingUser } from "~/api/features/consent/abstractions.js";
import { GetGrantUseCase } from "~/api/features/grants/getGrant/index.js";
import { GrantRevoker } from "~/api/features/revocation/abstractions.js";
import { RevokeMyConnectionUseCase as UseCaseAbstraction } from "./abstractions.js";

class RevokeMyConnectionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private getGrant: GetGrantUseCase.Interface,
        private revoker: GrantRevoker.Interface
    ) {}

    async execute(id: string) {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }

        const grant = await this.getGrant.execute(id);
        if (grant.isFail()) {
            return Result.fail(grant.error);
        }

        // Someone else's connection reads as missing: its existence isn't the user's to know.
        const found = grant.value;
        if (!found?.isUsable(Date.now()) || !found.isApprovedBy(user.value.identity.id)) {
            return Result.fail(new ConnectionNotFoundError(id));
        }

        const revoked = await this.revoker.revoke(found.id, "user");
        if (revoked.isFail()) {
            return Result.fail(revoked.error);
        }
        return Result.ok({ id: found.id, result: "revoked" as const });
    }
}

export const RevokeMyConnectionUseCase = UseCaseAbstraction.createImplementation({
    implementation: RevokeMyConnectionUseCaseImpl,
    dependencies: [ConsentingUser, GetGrantUseCase, GrantRevoker]
});
