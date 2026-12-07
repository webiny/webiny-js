import { Result } from "@webiny/feature/api";
import { GrantRepository } from "~/api/features/grants/abstractions.js";
import { RefreshTokenRepository } from "~/api/features/refreshTokens/abstractions.js";
import { GrantRevoker as Abstraction } from "./abstractions.js";

class GrantRevokerImpl implements Abstraction.Interface {
    constructor(
        private grants: GrantRepository.Interface,
        private refreshTokens: RefreshTokenRepository.Interface
    ) {}

    async revoke(grantId: string) {
        const grant = await this.grants.get(grantId);
        if (grant.isFail()) {
            return Result.fail(grant.error);
        }

        // An expired grant reads as missing, and stops working by itself.
        if (grant.value && grant.value.status !== "revoked") {
            const updated = await this.grants.update(grantId, {
                status: "revoked",
                revokedAt: Date.now()
            });
            if (updated.isFail()) {
                return Result.fail(updated.error);
            }
        }

        return this.refreshTokens.deleteByGrant(grantId);
    }
}

export const GrantRevoker = Abstraction.createImplementation({
    implementation: GrantRevokerImpl,
    dependencies: [GrantRepository, RefreshTokenRepository]
});
