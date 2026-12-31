import { KernelInstance } from "@webiny/api-kernel-core";
import { Result } from "@webiny/feature/api";
import type { ClientMetadataDocumentUrl } from "~/api/domain/ClientMetadataDocumentUrl.js";
import { OAuthUnknownClientError } from "~/api/domain/errors.js";
import { MetadataDocumentLifetime } from "~/api/domain/MetadataDocumentLifetime.js";
import { OAuthClient } from "~/api/domain/OAuthClient.js";
import { ClientMetadataDocumentCache } from "./abstractions.js";
import { ClientMetadataDocuments } from "./abstractions.js";
import { MetadataDocumentFetcher } from "./abstractions.js";

class FetchedClientMetadataDocumentsImpl implements ClientMetadataDocuments.Interface {
    constructor(
        private fetcher: MetadataDocumentFetcher.Interface,
        private cache: ClientMetadataDocumentCache.Interface,
        private kernel?: KernelInstance.Interface
    ) {}

    load(url: ClientMetadataDocumentUrl) {
        return this.cache.load({
            url: url.toString(),
            kernel: this.kernel,
            load: () => this.fetchClient(url)
        });
    }

    private async fetchClient(
        url: ClientMetadataDocumentUrl
    ): Promise<ClientMetadataDocumentCache.Load> {
        const clientId = url.toString();
        const refused = (reason: string): ClientMetadataDocumentCache.Load => {
            return {
                outcome: Result.fail(new OAuthUnknownClientError(clientId, reason)),
                expiresAt: MetadataDocumentLifetime.afterFailure().expiresAt(Date.now())
            };
        };

        const fetched = await this.fetcher.fetch(url);
        if (fetched.isFail()) {
            return refused(fetched.error.message);
        }

        const client = OAuthClient.fromMetadataDocument(url, fetched.value.document);
        if (client.isFail()) {
            return refused(client.error.message);
        }

        return {
            outcome: Result.ok(client.value),
            expiresAt: fetched.value.lifetime.expiresAt(Date.now())
        };
    }
}

export const FetchedClientMetadataDocuments = ClientMetadataDocuments.createImplementation({
    implementation: FetchedClientMetadataDocumentsImpl,
    dependencies: [
        MetadataDocumentFetcher,
        ClientMetadataDocumentCache,
        [KernelInstance, { optional: true }]
    ]
});
