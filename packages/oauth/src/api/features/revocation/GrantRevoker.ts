import { Result } from "@webiny/feature/api";
import { GetGrantUseCase } from "~/api/features/grants/getGrant/index.js";
import { UpdateGrantUseCase } from "~/api/features/grants/updateGrant/index.js";
import { DeleteGrantRefreshTokensUseCase } from "~/api/features/refreshTokens/deleteGrantRefreshTokens/index.js";
import { GrantRevoker as Abstraction } from "./abstractions.js";

class GrantRevokerImpl implements Abstraction.Interface {
    constructor(
        private getGrant: GetGrantUseCase.Interface,
        private updateGrant: UpdateGrantUseCase.Interface,
        private deleteGrantRefreshTokens: DeleteGrantRefreshTokensUseCase.Interface
    ) {}

    async revoke(grantId: string) {
        const grant = await this.getGrant.execute(grantId);
        if (grant.isFail()) {
            return Result.fail(grant.error);
        }

        // An expired grant reads as missing, and stops working by itself.
        if (grant.value && grant.value.status !== "revoked") {
            const updated = await this.updateGrant.execute(grantId, {
                status: "revoked",
                revokedAt: Date.now()
            });
            if (updated.isFail()) {
                return Result.fail(updated.error);
            }
        }

        return this.deleteGrantRefreshTokens.execute(grantId);
    }
}

export const GrantRevoker = Abstraction.createImplementation({
    implementation: GrantRevokerImpl,
    dependencies: [GetGrantUseCase, UpdateGrantUseCase, DeleteGrantRefreshTokensUseCase]
});
