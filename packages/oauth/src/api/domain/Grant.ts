import { Result } from "@webiny/feature/api";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { AccessTokenClaims } from "./AccessToken.js";
import { GrantTenants } from "./GrantTenants.js";
import { OAuthActor } from "./OAuthActor.js";
import type { OAuthClient } from "./OAuthClient.js";
import { OAuthProtocolError } from "./OAuthProtocolError.js";
import type { GrantDto, GrantStatus, OAuthIdentitySnapshot, StoredGrantDto } from "./types.js";
import { RecordId } from "./RecordId.js";
import { ResourceIndicator } from "./ResourceIndicator.js";

export interface CreateGrantParams {
    client: OAuthClient;
    tenants: GrantTenants;
    identity: OAuthIdentitySnapshot;
    scope: string;
    // The resource every token of the grant is for (RFC 8707), or `null` for the API itself.
    resource: string | null;
    // The host the client sends the user back to after consent, `null` for a device login.
    redirectHost: string | null;
    now: number;
    // Seconds.
    lifetime: number;
}

/**
 * What a user approved: one client acting as them in the tenants they ticked, until its absolute
 * expiry.
 */
export class Grant {
    private constructor(private readonly dto: GrantDto) {}

    /** A new, active grant: `client` acts as `identity` in `tenants` until its absolute expiry. */
    static create(params: CreateGrantParams): Grant {
        return new Grant({
            id: RecordId.generate().toString(),
            tenants: params.tenants.toArray(),
            clientId: params.client.id,
            clientName: params.client.name,
            identity: params.identity,
            scope: params.scope,
            resource: params.resource,
            redirectHost: params.redirectHost,
            status: "active",
            createdAt: params.now,
            expiresAt: params.now + params.lifetime * 1000,
            lastUsedAt: null,
            revokedAt: null
        });
    }

    /**
     * A grant as storage holds it. One stored before resources is for the API itself (`resource`
     * `null`), one stored before tenant lists covers no tenant, and a missing timestamp or redirect
     * host is `null`.
     */
    static fromStored(stored: StoredGrantDto): Grant {
        return new Grant({
            ...stored,
            tenants: stored.tenants ?? [],
            resource: stored.resource ?? null,
            redirectHost: stored.redirectHost ?? null,
            lastUsedAt: stored.lastUsedAt ?? null,
            revokedAt: stored.revokedAt ?? null
        });
    }

    get id(): string {
        return this.dto.id;
    }

    /** The tenants the grant covers, in the order the user ticked them. */
    get tenants(): GrantTenants {
        return GrantTenants.fromStored(this.dto.tenants);
    }

    /** Whether a token of the grant is accepted in `tenantId`. */
    covers(tenantId: string): boolean {
        return this.tenants.includes(tenantId);
    }

    /**
     * The tenants the grant still covers once `tenantId` is taken off it. When none are left, the
     * grant is revoked instead of updated.
     */
    tenantsWithout(tenantId: string): GrantTenants {
        return this.tenants.without(tenantId);
    }

    get clientId(): string {
        return this.dto.clientId;
    }

    /** Whether `identityId` approved the grant: the user it acts as, who may revoke it. */
    isApprovedBy(identityId: string): boolean {
        return this.dto.identity.id === identityId;
    }

    get redirectHost(): string | null {
        return this.dto.redirectHost;
    }

    get clientName(): string {
        return this.dto.clientName;
    }

    get identity(): OAuthIdentitySnapshot {
        return this.dto.identity;
    }

    get scope(): string {
        return this.dto.scope;
    }

    /**
     * The resource the grant's tokens are for: their `aud`. A grant for the API itself (and one
     * stored before resources existed) has no resource: its tokens are for the API's URL at the time
     * they're signed, `issuer`, so they keep working when the API is reached at another URL.
     */
    audience(issuer: string): string {
        return this.dto.resource ?? issuer;
    }

    /**
     * Whether a token request may name `requested` as its `resource` (RFC 8707 §2.2). A grant is for
     * one resource, chosen when the client asked for consent: a token request may repeat it or leave
     * it out, never ask for another.
     */
    servesResource(
        requested: string | undefined,
        issuer: string
    ): Result<void, OAuthProtocolError> {
        if (requested === undefined) {
            return Result.ok();
        }

        const indicator = ResourceIndicator.parse(requested);
        if (indicator.isFail()) {
            return Result.fail(indicator.error);
        }

        const audience = ResourceIndicator.under(this.audience(issuer), "");
        if (!audience.is(indicator.value)) {
            return Result.fail(
                OAuthProtocolError.invalidTarget(
                    `This login was approved for the resource "${audience.toString()}", not "${requested}".`
                )
            );
        }
        return Result.ok();
    }

    get status(): GrantStatus {
        return this.dto.status;
    }

    get createdAt(): number {
        return this.dto.createdAt;
    }

    get expiresAt(): number {
        return this.dto.expiresAt;
    }

    get lastUsedAt(): number | null {
        return this.dto.lastUsedAt;
    }

    get revokedAt(): number | null {
        return this.dto.revokedAt;
    }

    /** Whether the grant still lets its client in: not revoked, and not past its absolute expiry. */
    isUsable(now: number): boolean {
        return this.dto.status === "active" && this.dto.expiresAt > now;
    }

    /**
     * Whether the grant still backs a token with these (verified) claims: it is usable, and the
     * token names its client and user. Revoking the grant, or its absolute expiry, ends every token
     * issued for it. Which tenants the token works in is the grant's to say (`covers`).
     */
    backs(claims: AccessTokenClaims, now: number): boolean {
        return (
            this.isUsable(now) &&
            this.dto.clientId === claims.client_id &&
            this.dto.identity.id === claims.sub
        );
    }

    /**
     * Who a token for this grant acts as in `tenantId`, one of the tenants it covers: the user's
     * snapshot as an `admin` identity, so their permissions load by identity id from their current
     * roles in that tenant, like an Admin request's. `context.oauth` names the client acting for
     * them.
     */
    toIdentityData(tenantId: string): IdentityData {
        return {
            id: this.dto.identity.id,
            displayName: this.dto.identity.displayName,
            type: "admin",
            profile: {
                email: this.dto.identity.email ?? undefined,
                // The user's Webiny record is the source of truth, not an IdP's claims.
                external: false
            },
            context: {
                canAccessTenant: true,
                defaultTenantId: tenantId,
                oauth: OAuthActor.forGrant(this).toData()
            }
        };
    }

    /** Whether the grant is past its absolute expiry. */
    hasExpired(now: number): boolean {
        return this.dto.expiresAt <= now;
    }

    toDto(): GrantDto {
        return { ...this.dto };
    }
}
