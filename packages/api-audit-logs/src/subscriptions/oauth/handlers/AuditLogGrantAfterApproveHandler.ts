import { GrantAfterApproveEventHandler } from "@webiny/oauth/api/index.js";
import { AUDIT } from "~/config.js";
import { OAuthAuditRecorder } from "../abstractions.js";
import { OAuthConnectionAudit } from "../OAuthConnectionAudit.js";

class AuditLogGrantAfterApproveHandlerImpl implements GrantAfterApproveEventHandler.Interface {
    constructor(private recorder: OAuthAuditRecorder.Interface) {}

    async handle(event: GrantAfterApproveEventHandler.Event): Promise<void> {
        const { grant } = event.payload;
        const audit = OAuthConnectionAudit.of(grant);
        // In every tenant the user ticked: each one's admins see the app that got in there.
        await this.recorder.record(grant, grant.tenants.toArray(), {
            audit: AUDIT.OAUTH.CONNECTION.APPROVE,
            message: audit.approvedMessage(),
            content: { after: audit.describe() }
        });
    }
}

export const AuditLogGrantAfterApproveHandler = GrantAfterApproveEventHandler.createImplementation({
    implementation: AuditLogGrantAfterApproveHandlerImpl,
    dependencies: [OAuthAuditRecorder]
});
