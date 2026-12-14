import { GrantAfterRevokeEventHandler } from "@webiny/oauth/api/index.js";
import { AUDIT } from "~/config.js";
import { OAuthAuditRecorder } from "../abstractions.js";
import { OAuthConnectionAudit } from "../OAuthConnectionAudit.js";

class AuditLogGrantAfterRevokeHandlerImpl implements GrantAfterRevokeEventHandler.Interface {
    constructor(private recorder: OAuthAuditRecorder.Interface) {}

    async handle(event: GrantAfterRevokeEventHandler.Event): Promise<void> {
        const { grant, reason } = event.payload;
        const audit = OAuthConnectionAudit.of(grant);
        // A reused refresh token means someone else holds the connection's tokens: its own action.
        const action =
            reason === "refreshTokenReuse"
                ? AUDIT.OAUTH.CONNECTION.REFRESH_TOKEN_REUSE
                : AUDIT.OAUTH.CONNECTION.REVOKE;
        await this.recorder.record(grant, grant.tenants.toArray(), {
            audit: action,
            message: audit.revokedMessage(reason),
            content: { before: audit.describe(), after: { status: "revoked", reason } }
        });
    }
}

export const AuditLogGrantAfterRevokeHandler = GrantAfterRevokeEventHandler.createImplementation({
    implementation: AuditLogGrantAfterRevokeHandlerImpl,
    dependencies: [OAuthAuditRecorder]
});
