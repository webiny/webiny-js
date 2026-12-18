import { ClientMetadataDocumentCache } from "./abstractions.js";
import type { ClientMetadataDocuments } from "./abstractions.js";

// Enough for every client a deployment talks to; the oldest entry goes when it's full.
const MAX_ENTRIES = 500;

interface Entry {
    outcome: Promise<ClientMetadataDocuments.Outcome>;
    // Until the load settles, it's reused by everyone who asks.
    expiresAt: number;
}

class MemoryClientMetadataDocumentCacheImpl implements ClientMetadataDocumentCache.Interface {
    private readonly entries = new Map<string, Entry>();

    get(url: string, now: number): Promise<ClientMetadataDocuments.Outcome> | null {
        const entry = this.entries.get(url);
        if (!entry) {
            return null;
        }
        if (entry.expiresAt <= now) {
            this.entries.delete(url);
            return null;
        }
        return entry.outcome;
    }

    set(url: string, load: Promise<ClientMetadataDocumentCache.Load>): void {
        const entry: Entry = {
            outcome: load.then(settled => settled.outcome),
            expiresAt: Number.POSITIVE_INFINITY
        };

        this.entries.delete(url);
        if (this.entries.size >= MAX_ENTRIES) {
            const [oldest] = this.entries.keys();
            this.entries.delete(oldest);
        }
        this.entries.set(url, entry);

        load.then(
            settled => {
                entry.expiresAt = settled.expiresAt;
            },
            () => {
                // A load that threw isn't an outcome to reuse; the next request tries again.
                if (this.entries.get(url) === entry) {
                    this.entries.delete(url);
                }
            }
        );
    }
}

export const MemoryClientMetadataDocumentCache = ClientMetadataDocumentCache.createImplementation({
    implementation: MemoryClientMetadataDocumentCacheImpl,
    dependencies: []
});
