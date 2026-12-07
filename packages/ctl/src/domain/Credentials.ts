import { z } from "zod";
import { Result } from "@webiny/feature/api";
import { OAuthServerError } from "./errors.js";
import { REFRESH_AHEAD_SECONDS } from "./constants.js";

// A successful token response from Webiny (RFC 6749 §5.1, plus the grant's `tenant`).
const tokenResponseSchema = z.object({
    access_token: z.string().min(1),
    token_type: z.string(),
    expires_in: z.number().positive(),
    refresh_token: z.string().min(1),
    tenant: z.string().min(1)
});

const storedSchema = z.object({
    accessToken: z.string().min(1),
    refreshToken: z.string().min(1),
    // Epoch milliseconds.
    accessTokenExpiresAt: z.number(),
    tenant: z.string().min(1)
});

type StoredCredentials = z.infer<typeof storedSchema>;

/**
 * One login's tokens: what the credential store keeps per profile. The refresh token rotates on
 * every refresh, so the stored copy must always be replaced with the new one.
 */
export class Credentials {
    private constructor(private readonly data: StoredCredentials) {}

    static fromTokenResponse(body: unknown, now: number): Result<Credentials, OAuthServerError> {
        const parsed = tokenResponseSchema.safeParse(body);
        if (!parsed.success) {
            return Result.fail(
                OAuthServerError.invalidResponse(
                    "The token endpoint answered without an access token, a refresh token and a tenant."
                )
            );
        }
        if (parsed.data.token_type.toLowerCase() !== "bearer") {
            return Result.fail(
                OAuthServerError.invalidResponse(
                    `The token endpoint issued a "${parsed.data.token_type}" token; webinyctl needs a Bearer token.`
                )
            );
        }
        return Result.ok(
            new Credentials({
                accessToken: parsed.data.access_token,
                refreshToken: parsed.data.refresh_token,
                accessTokenExpiresAt: now + parsed.data.expires_in * 1000,
                tenant: parsed.data.tenant
            })
        );
    }

    // `null` when what's stored isn't credentials, e.g. written by another version.
    static fromStored(serialized: string): Credentials | null {
        let json: unknown;
        try {
            json = JSON.parse(serialized);
        } catch {
            return null;
        }
        const parsed = storedSchema.safeParse(json);
        if (!parsed.success) {
            return null;
        }
        return new Credentials(parsed.data);
    }

    get accessToken(): string {
        return this.data.accessToken;
    }

    get refreshToken(): string {
        return this.data.refreshToken;
    }

    get tenant(): string {
        return this.data.tenant;
    }

    get accessTokenExpiresAt(): Date {
        return new Date(this.data.accessTokenExpiresAt);
    }

    // Refresh a little ahead of expiry, so a token never runs out on the way to the API.
    needsRefresh(now: number): boolean {
        return this.data.accessTokenExpiresAt - REFRESH_AHEAD_SECONDS * 1000 <= now;
    }

    serialize(): string {
        return JSON.stringify(this.data);
    }
}
