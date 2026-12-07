import type { OAuthClient } from "./OAuthClient.js";
import type { GrantDto, GrantStatus, OAuthIdentitySnapshot } from "./types.js";
import { RecordId } from "./RecordId.js";

export interface CreateGrantParams {
    client: OAuthClient;
    tenant: string;
    identity: OAuthIdentitySnapshot;
    scope: string;
    now: number;
    // Seconds.
    lifetime: number;
}

/** What a user approved: one client acting as them in one tenant, until its absolute expiry. */
export class Grant {
    private constructor(private readonly dto: GrantDto) {}

    /** A new, active grant: `client` acts as `identity` in `tenant` until its absolute expiry. */
    static create(params: CreateGrantParams): Grant {
        return new Grant({
            id: RecordId.generate().toString(),
            tenant: params.tenant,
            clientId: params.client.id,
            clientName: params.client.name,
            identity: params.identity,
            scope: params.scope,
            status: "active",
            createdAt: params.now,
            expiresAt: params.now + params.lifetime * 1000,
            lastUsedAt: null,
            revokedAt: null
        });
    }

    /** A grant as storage holds it. */
    static fromStored(dto: GrantDto): Grant {
        return new Grant({ ...dto });
    }

    get id(): string {
        return this.dto.id;
    }

    get tenant(): string {
        return this.dto.tenant;
    }

    get clientId(): string {
        return this.dto.clientId;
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

    /** Whether the grant is past its absolute expiry. */
    hasExpired(now: number): boolean {
        return this.dto.expiresAt <= now;
    }

    toDto(): GrantDto {
        return { ...this.dto };
    }
}
