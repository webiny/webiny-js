import { ProcessCache } from "@webiny/api-core/features/processCache/index.js";
import { ClientMetadataDocumentCache } from "./abstractions.js";
import type { ClientMetadataDocuments } from "./abstractions.js";

// Enough for every client a deployment talks to; the oldest entry goes when it's full.
const MAX_ENTRIES = 500;

class MemoryClientMetadataDocumentCacheImpl implements ClientMetadataDocumentCache.Interface {
    private readonly outcomes = new ProcessCache<ClientMetadataDocuments.Outcome>(MAX_ENTRIES);

    load(params: ClientMetadataDocumentCache.LoadParams): Promise<ClientMetadataDocuments.Outcome> {
        return this.outcomes.load({
            key: params.url,
            owner: params.kernel,
            load: async () => {
                const settled = await params.load();
                return {
                    value: settled.outcome,
                    expiresAt: settled.expiresAt,
                    failed: settled.outcome.isFail()
                };
            }
        });
    }
}

export const MemoryClientMetadataDocumentCache = ClientMetadataDocumentCache.createImplementation({
    implementation: MemoryClientMetadataDocumentCacheImpl,
    dependencies: []
});
