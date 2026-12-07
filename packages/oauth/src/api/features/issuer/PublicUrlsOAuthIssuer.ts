import { Result } from "@webiny/feature/api";
import { getHeader } from "@webiny/api-kernel-core";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { IssuerUnknownError } from "~/api/domain/errors.js";
import { OAuthIssuer } from "./abstractions.js";

// The first value of a header a chain of proxies may have appended to (`https, http`).
const firstValue = (value: string): string => {
    const [first] = value.split(",");
    return first.trim();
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
    const prefix = firstValue(getHeader(headers, "x-forwarded-prefix")).replace(/\/+$/, "");

    return `${proto}://${host}${prefix}`;
};

/**
 * The API's public URL from the deployment (`PublicUrls`): the service manifest on AWS,
 * `WEBINY_API_URL` in standalone. A deployment that doesn't know it falls back to the URL the
 * request came in on.
 */
class PublicUrlsOAuthIssuerImpl implements OAuthIssuer.Interface {
    constructor(private publicUrls: PublicUrls.Interface) {}

    async get(request: OAuthIssuer.Request) {
        const apiUrl = await this.publicUrls.getApiUrl();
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
    dependencies: [PublicUrls]
});
