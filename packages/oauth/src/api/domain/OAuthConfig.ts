import { DEFAULT_LIFETIMES } from "./constants.js";
import { OAuthClientPolicy } from "./OAuthClientPolicy.js";
import type { OAuthClientPolicyInput } from "./OAuthClientPolicy.js";
import { IssuerDomain } from "./IssuerDomain.js";

/** Lifetimes, in seconds. */
export interface OAuthLifetimes {
    // Absolute: refreshing never extends a grant past it.
    readonly grant: number;
    readonly accessToken: number;
    readonly authorizationRequest: number;
    readonly authorizationCode: number;
    readonly deviceAuthorization: number;
    // How long a self-registered client lasts unless a user approves it.
    readonly unapprovedClient: number;
}

export interface OAuthConfigInput {
    grantLifetime?: unknown;
    accessTokenLifetime?: unknown;
    clients?: OAuthClientPolicyInput;
    issuerDomain?: unknown;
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
 * falls back to its default, the client policy is open unless the project narrows it, an issuer
 * domain that isn't a bare domain is ignored, and an empty key means none.
 */
export class OAuthConfig {
    public readonly lifetimes: OAuthLifetimes;
    // Which clients may register and where they may send the browser.
    public readonly clients: OAuthClientPolicy;
    /*
     * The domain the issuer uses instead of the deployment's, e.g. `abc.ngrok.app` for a tunnel; it
     * builds the issuer from the path Webiny would use anyway. `null`: the deployment's URL.
     */
    public readonly issuerDomain: IssuerDomain | null;
    // A key the deployment provides, used instead of the stored ones.
    public readonly signingKey: string | null;

    private constructor(
        lifetimes: OAuthLifetimes,
        clients: OAuthClientPolicy,
        issuerDomain: IssuerDomain | null,
        signingKey: string | null
    ) {
        this.lifetimes = lifetimes;
        this.clients = clients;
        this.issuerDomain = issuerDomain;
        this.signingKey = signingKey;
    }

    public static create(input: OAuthConfigInput = {}): OAuthConfig {
        const lifetimes: OAuthLifetimes = {
            grant: toSeconds(input.grantLifetime, DEFAULT_LIFETIMES.grant),
            accessToken: toSeconds(input.accessTokenLifetime, DEFAULT_LIFETIMES.accessToken),
            authorizationRequest: DEFAULT_LIFETIMES.authorizationRequest,
            authorizationCode: DEFAULT_LIFETIMES.authorizationCode,
            deviceAuthorization: DEFAULT_LIFETIMES.deviceAuthorization,
            unapprovedClient: DEFAULT_LIFETIMES.unapprovedClient
        };
        const clients = OAuthClientPolicy.create(input.clients);
        const issuerDomain = IssuerDomain.fromUnknown(input.issuerDomain);
        const signingKey = input.signingKey?.trim() ? input.signingKey : null;

        return new OAuthConfig(lifetimes, clients, issuerDomain, signingKey);
    }
}
