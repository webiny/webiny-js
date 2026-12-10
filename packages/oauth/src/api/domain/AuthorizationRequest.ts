import type { AuthorizationRequestDto, StoredAuthorizationRequestDto } from "./types.js";
import { Expiry } from "./Expiry.js";
import { RecordId } from "./RecordId.js";

export interface CreateAuthorizationRequestParams {
    clientId: string;
    redirectUri: string;
    state: string;
    codeChallenge: string;
    scope: string;
    // The resource the token will be for (RFC 8707), or `null` for the API itself.
    resource: string | null;
    issuer: string;
    now: number;
    // Seconds.
    lifetime: number;
}

/** An `/oauth/authorize` request waiting for the user to approve or deny it in Admin. */
export class AuthorizationRequest {
    private constructor(private readonly dto: AuthorizationRequestDto) {}

    /** A new request, waiting for the user until its lifetime runs out. */
    static create(params: CreateAuthorizationRequestParams): AuthorizationRequest {
        return new AuthorizationRequest({
            id: RecordId.generate().toString(),
            clientId: params.clientId,
            redirectUri: params.redirectUri,
            state: params.state,
            codeChallenge: params.codeChallenge,
            codeChallengeMethod: "S256",
            scope: params.scope,
            resource: params.resource,
            issuer: params.issuer,
            createdAt: params.now,
            expiresAt: params.now + params.lifetime * 1000
        });
    }

    /** A request as storage holds it. One stored before resources is for the API itself. */
    static fromStored(stored: StoredAuthorizationRequestDto): AuthorizationRequest {
        return new AuthorizationRequest({
            ...stored,
            resource: stored.resource ?? null
        });
    }

    get id(): string {
        return this.dto.id;
    }

    get clientId(): string {
        return this.dto.clientId;
    }

    get redirectUri(): string {
        return this.dto.redirectUri;
    }

    get state(): string {
        return this.dto.state;
    }

    get codeChallenge(): string {
        return this.dto.codeChallenge;
    }

    get codeChallengeMethod(): "S256" {
        return this.dto.codeChallengeMethod;
    }

    get scope(): string {
        return this.dto.scope;
    }

    /** The resource the token will be for, its audience; `null` for the API itself. */
    get resource(): string | null {
        return this.dto.resource;
    }

    /** The issuer the client discovered, sent back as `iss` with the code (RFC 9207). */
    get issuer(): string {
        return this.dto.issuer;
    }

    get createdAt(): number {
        return this.dto.createdAt;
    }

    get expiresAt(): number {
        return this.dto.expiresAt;
    }

    /** Whether it no longer counts at `now` (ms). Storage may not have deleted it yet. */
    hasExpired(now: number): boolean {
        return Expiry.at(this.dto.expiresAt).hasPassed(now);
    }

    toDto(): AuthorizationRequestDto {
        return { ...this.dto };
    }
}
