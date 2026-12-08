import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import type { GrantRevocationReason } from "~/api/domain/types.js";
import { GetGrantUseCase } from "~/api/features/grants/getGrant/index.js";
import { UpdateGrantUseCase } from "~/api/features/grants/updateGrant/index.js";
import { DeleteGrantRefreshTokensUseCase } from "~/api/features/refreshTokens/deleteGrantRefreshTokens/index.js";
import { GrantRevoker as Abstraction } from "./abstractions.js";
import { GrantAfterRevokeEvent } from "./events.js";

class GrantRevokerImpl implements Abstraction.Interface {
    constructor(
        private getGrant: GetGrantUseCase.Interface,
        private updateGrant: UpdateGrantUseCase.Interface,
        private deleteGrantRefreshTokens: DeleteGrantRefreshTokensUseCase.Interface,
        private eventPublisher: EventPublisher.Interface
    ) {}

    async revoke(grantId: string, reason: GrantRevocationReason) {
        const grant = await this.getGrant.execute(grantId);
        if (grant.isFail()) {
            return Result.fail(grant.error);
        }

        // An expired grant reads as missing, and stops working by itself.
        const active = grant.value && grant.value.status !== "revoked" ? grant.value : null;
        if (active) {
            const updated = await this.updateGrant.execute(grantId, {
                status: "revoked",
                revokedAt: Date.now()
            });
            if (updated.isFail()) {
                return Result.fail(updated.error);
            }
        }

        const deleted = await this.deleteGrantRefreshTokens.execute(grantId);
        if (deleted.isFail()) {
            return Result.fail(deleted.error);
        }

        if (active) {
            await this.eventPublisher.publish(new GrantAfterRevokeEvent({ grant: active, reason }));
        }
        return Result.ok();
    }
}

export const GrantRevoker = Abstraction.createImplementation({
    implementation: GrantRevokerImpl,
    dependencies: [
        GetGrantUseCase,
        UpdateGrantUseCase,
        DeleteGrantRefreshTokensUseCase,
        EventPublisher
    ]
});
