import { Expiry } from "./Expiry.js";
import type {
    RefreshTokenDto,
    RefreshTokenRotation,
    RefreshTokenStatus,
    StoredRefreshTokenDto
} from "./types.js";

export interface CreateRefreshTokenParams {
    // The hash of the token; the token itself is never stored.
    tokenHash: string;
    grantId: string;
    clientId: string;
    now: number;
    // Ms. A refresh token can't outlive its grant: this is the grant's absolute expiry.
    expiresAt: number;
}

/**
 * A refresh token, stored under the hash of the token. Exchanged once: the exchange rotates it and
 * hands out a new one (OAuth 2.1 §4.3.1).
 */
export class RefreshToken {
    /*
     * How long, in seconds, a token that was just exchanged reads as a concurrent refresh rather
     * than reuse: a client refreshing from several requests at once, or retrying one that timed out,
     * is refused without its grant being revoked. After this, presenting it revokes the grant.
     */
    static readonly REUSE_GRACE = 10;

    private constructor(private readonly dto: RefreshTokenDto) {}

    /** A new token, active until it is exchanged or its grant expires. */
    static create(params: CreateRefreshTokenParams): RefreshToken {
        return new RefreshToken({
            tokenHash: params.tokenHash,
            grantId: params.grantId,
            clientId: params.clientId,
            status: "active",
            createdAt: params.now,
            expiresAt: params.expiresAt,
            rotatedAt: null,
            rotationId: null
        });
    }

    /** A token as storage holds it. One stored before rotation was recorded has neither field. */
    static fromStored(stored: StoredRefreshTokenDto): RefreshToken {
        return new RefreshToken({
            ...stored,
            rotatedAt: stored.rotatedAt ?? null,
            rotationId: stored.rotationId ?? null
        });
    }

    get tokenHash(): string {
        return this.dto.tokenHash;
    }

    get grantId(): string {
        return this.dto.grantId;
    }

    get clientId(): string {
        return this.dto.clientId;
    }

    get status(): RefreshTokenStatus {
        return this.dto.status;
    }

    get createdAt(): number {
        return this.dto.createdAt;
    }

    get expiresAt(): number {
        return this.dto.expiresAt;
    }

    get rotatedAt(): number | null {
        return this.dto.rotatedAt;
    }

    get rotationId(): string | null {
        return this.dto.rotationId;
    }

    /** Whether the token was issued to `clientId`: only that client may exchange it. */
    isIssuedTo(clientId: string): boolean {
        return this.dto.clientId === clientId;
    }

    /** Whether it has been exchanged. A rotated token presented again is reuse. */
    isRotated(): boolean {
        return this.dto.status === "rotated";
    }

    /** Whether `rotation` is the exchange that holds it: of two that overlap, the last write wins. */
    isRotatedBy(rotation: RefreshTokenRotation): boolean {
        return this.dto.rotationId === rotation.id;
    }

    /*
     * Whether it was rotated moments ago: presented again now, it is a client refreshing from
     * several requests at once or retrying one that timed out, not two parties holding the grant's
     * tokens.
     */
    wasRotatedWithinGrace(now: number): boolean {
        if (!this.isRotated() || this.dto.rotatedAt === null) {
            return false;
        }
        return now - this.dto.rotatedAt < RefreshToken.REUSE_GRACE * 1000;
    }

    /** Whether it no longer counts at `now` (ms). Storage may not have deleted it yet. */
    hasExpired(now: number): boolean {
        return Expiry.at(this.dto.expiresAt).hasPassed(now);
    }

    toDto(): RefreshTokenDto {
        return { ...this.dto };
    }
}
