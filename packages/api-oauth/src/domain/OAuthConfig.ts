import { DEFAULT_LIFETIMES } from "./constants.js";

/** Lifetimes, in seconds. */
export interface OAuthLifetimes {
    // Absolute: refreshing never extends a grant past it.
    readonly grant: number;
    readonly accessToken: number;
    readonly authorizationRequest: number;
    readonly authorizationCode: number;
    readonly deviceAuthorization: number;
}

export interface OAuthConfigInput {
    grantLifetime?: unknown;
    accessTokenLifetime?: unknown;
    signingKey?: string | null;
}

// A positive number of seconds, or the default.
const toSeconds = (value: unknown, fallback: number): number => {
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
        return Math.floor(value);
    }
    return fallback;
};

/**
 * How the authorization server is set up. `create` turns raw values (the `OAuth` build param, the
 * `WEBINY_OAUTH_SIGNING_KEY` env var) into valid ones: a lifetime that is not a positive number
 * falls back to its default, and an empty key means none.
 */
export class OAuthConfig {
    public readonly lifetimes: OAuthLifetimes;
    // A key the deployment provides, used instead of the stored ones.
    public readonly signingKey: string | null;

    private constructor(lifetimes: OAuthLifetimes, signingKey: string | null) {
        this.lifetimes = lifetimes;
        this.signingKey = signingKey;
    }

    public static create(input: OAuthConfigInput = {}): OAuthConfig {
        const lifetimes: OAuthLifetimes = {
            grant: toSeconds(input.grantLifetime, DEFAULT_LIFETIMES.grant),
            accessToken: toSeconds(input.accessTokenLifetime, DEFAULT_LIFETIMES.accessToken),
            authorizationRequest: DEFAULT_LIFETIMES.authorizationRequest,
            authorizationCode: DEFAULT_LIFETIMES.authorizationCode,
            deviceAuthorization: DEFAULT_LIFETIMES.deviceAuthorization
        };
        const signingKey = input.signingKey?.trim() ? input.signingKey : null;

        return new OAuthConfig(lifetimes, signingKey);
    }
}
