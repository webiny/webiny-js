import type { GenericRecord } from "@webiny/api/types.js";
import type { Grant, GrantRevocationReason } from "@webiny/oauth/api/index.js";

const REVOCATION_REASONS: Record<GrantRevocationReason, string> = {
    client: "the app logged out",
    user: "its user revoked it",
    admin: "an admin revoked it in its last tenant",
    authorizationCodeReuse: "its authorization code was used twice",
    refreshTokenReuse: "a refresh token was used twice",
    revalidation: "its user no longer has access",
    userDeleted: "its user was deleted in its last tenant",
    tenantDisabled: "its last tenant was disabled",
    tenantDeleted: "its last tenant was deleted"
};

/** What an audit log says about a connection: who connected which app, and how it changed. */
export class OAuthConnectionAudit {
    private constructor(private readonly grant: Grant) {}

    static of(grant: Grant): OAuthConnectionAudit {
        return new OAuthConnectionAudit(grant);
    }

    /** The connection as each of its logs records it. */
    describe(): GenericRecord {
        const { grant } = this;
        return {
            connection: grant.id,
            client: { id: grant.clientId, name: grant.clientName },
            user: {
                id: grant.identity.id,
                displayName: grant.identity.displayName,
                email: grant.identity.email ?? null
            },
            tenants: grant.tenants.toArray(),
            redirectHost: grant.redirectHost,
            expiresAt: new Date(grant.expiresAt).toISOString()
        };
    }

    approvedMessage(): string {
        return `${this.grant.identity.displayName} connected ${this.grant.clientName}`;
    }

    revokedMessage(reason: GrantRevocationReason): string {
        return `${this.grant.clientName} was disconnected: ${REVOCATION_REASONS[reason]}`;
    }

    tenantRemovedMessage(tenantId: string): string {
        return `${this.grant.clientName} lost access in tenant "${tenantId}"`;
    }
}
