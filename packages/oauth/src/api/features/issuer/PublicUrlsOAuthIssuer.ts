import { Result } from "@webiny/feature/api";
import { getHeader } from "@webiny/api-kernel-core";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import type { PublicUrl } from "@webiny/api-core/features/publicUrls/index.js";
import { IssuerUnknownError } from "~/api/domain/errors.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { OAuthIssuer } from "./abstractions.js";

// The first value of a header a chain of proxies may have appended to (`https, http`).
const firstValue = (value: string): string => {
    const [first] = value.split(",");
    return first.trim();
};

// The path the API is served under, from the proxy in front of it (`/api` behind the standalone dev proxy).
const prefixFromHeaders = (headers: Record<string, string>): string => {
    return firstValue(getHeader(headers, "x-forwarded-prefix")).replace(/\/+$/, "");
};

/**
 * The API's own URL as the client reached it, for a deployment that doesn't know its public URL.
 * Proxies in front of the API say what the client used: `x-forwarded-host`, `x-forwarded-proto` and
 * `x-forwarded-prefix` (the standalone dev proxy serves the API under `/api`). `null` without a host.
 */
const urlFromHeaders = (headers: Record<string, string>): string | null => {
    const forwardedHost = firstValue(getHeader(headers, "x-forwarded-host"));
    const host = forwardedHost || getHeader(headers, "host");
    if (!host) {
        return null;
    }

    const proto = firstValue(getHeader(headers, "x-forwarded-proto")) || "https";

    return `${proto}://${host}${prefixFromHeaders(headers)}`;
};

// The path of a known URL, without a trailing slash: `` for an origin.
const pathOf = (url: PublicUrl): string => {
    return new URL(url.toString()).pathname.replace(/\/+$/, "");
};

/**
 * The API's public URL from the deployment (`PublicUrls`): the service manifest on AWS,
 * `WEBINY_API_URL` in standalone. A deployment that doesn't know it falls back to the URL the
 * request came in on.
 *
 * The project's `<OAuth issuerDomain="abc.ngrok.app" />` replaces the domain, and only the domain:
 * the issuer is `https://abc.ngrok.app` plus the path that URL has (`/api` behind the standalone
 * dev proxy, none on AWS).
 */
class PublicUrlsOAuthIssuerImpl implements OAuthIssuer.Interface {
    constructor(
        private publicUrls: PublicUrls.Interface,
        private config: OAuthConfig.Interface
    ) {}

    async get(request: OAuthIssuer.Request) {
        const apiUrl = await this.publicUrls.getApiUrl();

        const issuerDomain = this.config.issuerDomain;
        if (issuerDomain) {
            const path = apiUrl.isKnown() ? pathOf(apiUrl) : prefixFromHeaders(request.headers);
            return Result.ok(issuerDomain.toIssuer(path));
        }

        if (apiUrl.isKnown()) {
            return Result.ok(apiUrl.toString());
        }

        const fromRequest = urlFromHeaders(request.headers);
        if (fromRequest) {
            return Result.ok(fromRequest);
        }
        return Result.fail(new IssuerUnknownError());
    }
}

export const PublicUrlsOAuthIssuer = OAuthIssuer.createImplementation({
    implementation: PublicUrlsOAuthIssuerImpl,
    dependencies: [PublicUrls, OAuthConfig]
});
