import { Expiry } from "./Expiry.js";
import type {
    AuthorizationCodeDto,
    AuthorizationCodeRedemption,
    StoredAuthorizationCodeDto
} from "./types.js";

export interface CreateAuthorizationCodeParams {
    // The hash of the code; the code itself is never stored.
    codeHash: string;
    grantId: string;
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
    now: number;
    // Seconds.
    lifetime: number;
}

/**
 * An authorization code, stored under the hash of the code. Redeemed once, by the client it was
 * issued to, from the redirect URI it was issued for (RFC 6749 §4.1.3).
 */
export class AuthorizationCode {
    private constructor(private readonly dto: AuthorizationCodeDto) {}

    /** A new code, redeemable until its lifetime runs out. */
    static create(params: CreateAuthorizationCodeParams): AuthorizationCode {
        return new AuthorizationCode({
            codeHash: params.codeHash,
            grantId: params.grantId,
            clientId: params.clientId,
            redirectUri: params.redirectUri,
            codeChallenge: params.codeChallenge,
            codeChallengeMethod: "S256",
            createdAt: params.now,
            expiresAt: params.now + params.lifetime * 1000,
            usedAt: null,
            redemptionId: null
        });
    }

    /** A code as storage holds it. One stored before redemptions were recorded has none. */
    static fromStored(stored: StoredAuthorizationCodeDto): AuthorizationCode {
        return new AuthorizationCode({
            ...stored,
            usedAt: stored.usedAt ?? null,
            redemptionId: stored.redemptionId ?? null
        });
    }

    get codeHash(): string {
        return this.dto.codeHash;
    }

    get grantId(): string {
        return this.dto.grantId;
    }

    get clientId(): string {
        return this.dto.clientId;
    }

    get redirectUri(): string {
        return this.dto.redirectUri;
    }

    get codeChallenge(): string {
        return this.dto.codeChallenge;
    }

    get codeChallengeMethod(): "S256" {
        return this.dto.codeChallengeMethod;
    }

    get createdAt(): number {
        return this.dto.createdAt;
    }

    get expiresAt(): number {
        return this.dto.expiresAt;
    }

    get usedAt(): number | null {
        return this.dto.usedAt;
    }

    get redemptionId(): string | null {
        return this.dto.redemptionId;
    }

    /** Whether it was redeemed. Presented again, someone else may hold it. */
    wasRedeemed(): boolean {
        return this.dto.usedAt !== null;
    }

    /** Whether `redemption` is the one that holds it: of two that overlap, the last write wins. */
    isRedeemedBy(redemption: AuthorizationCodeRedemption): boolean {
        return this.dto.redemptionId === redemption.id;
    }

    /** Whether the code was issued to `clientId`: only that client may redeem it. */
    isIssuedTo(clientId: string): boolean {
        return this.dto.clientId === clientId;
    }

    /** Whether `uri` is the redirect URI the code was issued for, compared exactly (RFC 6749 §4.1.3). */
    matchesRedirectUri(uri: string): boolean {
        return this.dto.redirectUri === uri;
    }

    /** Whether it no longer counts at `now` (ms). Storage may not have deleted it yet. */
    hasExpired(now: number): boolean {
        return Expiry.at(this.dto.expiresAt).hasPassed(now);
    }

    toDto(): AuthorizationCodeDto {
        return { ...this.dto };
    }
}
