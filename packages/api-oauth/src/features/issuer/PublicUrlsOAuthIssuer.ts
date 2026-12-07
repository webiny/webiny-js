import { Result } from "@webiny/feature/api";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { IssuerUnknownError } from "~/domain/errors.js";
import { issuerFromRequest } from "~/domain/issuerFromRequest.js";
import { OAuthIssuer } from "./abstractions.js";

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

        const fromRequest = issuerFromRequest(request.headers);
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
