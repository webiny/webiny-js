import { GrantAfterTenantRemoveEventHandler } from "@webiny/oauth/api/index.js";
import { AUDIT } from "~/config.js";
import { OAuthAuditRecorder } from "../abstractions.js";
import { OAuthConnectionAudit } from "../OAuthConnectionAudit.js";

class AuditLogGrantAfterTenantRemoveHandlerImpl
    implements GrantAfterTenantRemoveEventHandler.Interface
{
    constructor(private recorder: OAuthAuditRecorder.Interface) {}

    async handle(event: GrantAfterTenantRemoveEventHandler.Event): Promise<void> {
        const { grant, tenantId, reason } = event.payload;
        const audit = OAuthConnectionAudit.of(grant);
        // In the tenant the app lost: a disabled or deleted one falls back to the request's tenant.
        await this.recorder.record(grant, [tenantId], {
            audit: AUDIT.OAUTH.CONNECTION.REMOVE_TENANT,
            message: audit.tenantRemovedMessage(tenantId),
            content: {
                before: audit.describe(),
                after: { removedTenant: tenantId, reason }
            }
        });
    }
}

export const AuditLogGrantAfterTenantRemoveHandler =
    GrantAfterTenantRemoveEventHandler.createImplementation({
        implementation: AuditLogGrantAfterTenantRemoveHandlerImpl,
        dependencies: [OAuthAuditRecorder]
    });
