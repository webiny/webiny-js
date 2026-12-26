import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import type { Grant } from "~/api/domain/Grant.js";
import type { GrantTenantRemovalReason } from "~/api/domain/types.js";
import { UpdateGrantUseCase } from "~/api/features/grants/updateGrant/index.js";
import { GrantRevoker, GrantTenantRemover as Abstraction } from "./abstractions.js";
import { GrantAfterTenantRemoveEvent } from "./events.js";

class GrantTenantRemoverImpl implements Abstraction.Interface {
    constructor(
        private updateGrant: UpdateGrantUseCase.Interface,
        private revoker: GrantRevoker.Interface,
        private eventPublisher: EventPublisher.Interface
    ) {}

    async remove(grant: Grant, tenantId: string, reason: GrantTenantRemovalReason) {
        if (!grant.covers(tenantId)) {
            return Result.ok<Abstraction.Removal>("removed");
        }

        const remaining = grant.tenantsWithout(tenantId);
        if (remaining.isEmpty()) {
            const revoked = await this.revoker.revoke(grant.id, reason);
            if (revoked.isFail()) {
                return Result.fail(revoked.error);
            }
            return Result.ok<Abstraction.Removal>("revoked");
        }

        const updated = await this.updateGrant.execute(grant.id, {
            tenants: remaining.toArray()
        });
        if (updated.isFail()) {
            return Result.fail(updated.error);
        }

        await this.eventPublisher.publish(
            new GrantAfterTenantRemoveEvent({ grant, tenantId, reason })
        );
        return Result.ok<Abstraction.Removal>("removed");
    }
}

export const GrantTenantRemover = Abstraction.createImplementation({
    implementation: GrantTenantRemoverImpl,
    dependencies: [UpdateGrantUseCase, GrantRevoker, EventPublisher]
});
