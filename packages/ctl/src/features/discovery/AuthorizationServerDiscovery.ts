import { Result } from "@webiny/feature/api";
import { AuthorizationServerDiscovery as Abstraction } from "./abstractions.js";
import { HttpClient } from "~/features/http/abstractions.js";
import { AuthorizationServerMetadata } from "~/domain/AuthorizationServerMetadata.js";
import { NotWebinyApiError } from "~/domain/errors.js";
import type { NetworkError } from "~/domain/errors.js";
import type { ApiUrl } from "~/domain/ApiUrl.js";

class AuthorizationServerDiscoveryImpl implements Abstraction.Interface {
    constructor(private http: HttpClient.Interface) {}

    async discover(apiUrl: ApiUrl) {
        const urls = apiUrl.metadataUrls();
        let networkError: NetworkError | null = null;
        let answered = false;
        let suggestedApiUrl: string | null = null;

        for (const url of urls) {
            const response = await this.http.getJson(url);
            if (response.isFail()) {
                networkError = response.error;
                continue;
            }
            answered = true;
            if (response.value.status !== 200) {
                continue;
            }
            const metadata = AuthorizationServerMetadata.parse(response.value.body);
            if (metadata && metadata.isFor(apiUrl)) {
                return Result.ok(metadata);
            }
            if (metadata) {
                suggestedApiUrl = metadata.issuer;
            }
        }

        // Nothing answered at all: the host is down or the URL is mistyped, not "not Webiny".
        if (!answered && networkError) {
            return Result.fail(networkError);
        }
        return Result.fail(
            new NotWebinyApiError({ apiUrl: apiUrl.toString(), tried: urls, suggestedApiUrl })
        );
    }
}

export const AuthorizationServerDiscovery = Abstraction.createImplementation({
    implementation: AuthorizationServerDiscoveryImpl,
    dependencies: [HttpClient]
});
