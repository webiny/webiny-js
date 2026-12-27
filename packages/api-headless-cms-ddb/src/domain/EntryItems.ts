import type { CompressionHandler } from "@webiny/utils/exports/api.js";
import { CompressedValue } from "@webiny/api-headless-cms/domain/contentEntry/CompressedValue.js";
import type { StoredEntryData } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import type { StoredEntryRevisionData } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { EntrySortKey } from "~/domain/EntrySortKey.js";

export interface EntryItem {
    SK: string;
    data: StoredEntryRevisionData & { modelId: string };
}

/* All items of one entry: its revisions, and copies of the latest and the published one. */
export class EntryItems {
    private constructor(
        private readonly entryId: string,
        private readonly items: EntryItem[]
    ) {}

    static from(entryId: string, items: EntryItem[]): EntryItems {
        return new EntryItems(entryId, items);
    }

    /* `null` when the entry was deleted while the tenant's entries were read. */
    async toStoredEntry(
        compression: CompressionHandler.Interface
    ): Promise<StoredEntryData | null> {
        const latestId = this.getIdAt(EntrySortKey.latest());
        const publishedId = this.getIdAt(EntrySortKey.published());
        const revisions = this.items.filter(item => EntrySortKey.isRevision(item.SK));
        if (revisions.length === 0) {
            return null;
        }
        return {
            modelId: revisions[0].data.modelId,
            entryId: this.entryId,
            revisions: await Promise.all(
                revisions.map(async ({ data }) => ({
                    isLatest: data.id === latestId,
                    isPublished: data.id === publishedId,
                    data: {
                        ...data,
                        values: await EntryItems.decompressIn(data.values, compression)
                    }
                }))
            )
        };
    }

    private getIdAt(sortKey: EntrySortKey): string | undefined {
        return this.items.find(item => sortKey.matches(item.SK))?.data.id;
    }

    /* Nested values too: the ones in object and dynamic zone fields are compressed one by one. */
    private static async decompressIn<T>(
        value: T,
        compression: CompressionHandler.Interface
    ): Promise<T> {
        if (Array.isArray(value)) {
            const items = value.map(item => EntryItems.decompressIn(item, compression));
            return (await Promise.all(items)) as T;
        }
        if (typeof value !== "object" || value === null) {
            return value;
        }
        const compressed = CompressedValue.parse(value);
        if (compressed) {
            // Kept when it turns out not to be one.
            return ((await compressed.decompress(compression)) ?? value) as T;
        }
        const entries = Object.entries(value).map(async ([key, item]) => {
            return [key, await EntryItems.decompressIn(item, compression)] as const;
        });
        return Object.fromEntries(await Promise.all(entries)) as T;
    }
}
