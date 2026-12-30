import type { GraphQLSchema } from "graphql";
import type { CmsSchemaCacheLimit } from "~/domain/schemaCache/CmsSchemaCacheLimit.js";

interface CacheEntry {
    key: string;
    schema: GraphQLSchema;
    size: number;
}

interface SetParams {
    id: string;
    key: string;
    schema: GraphQLSchema;
    modelCount: number;
    limit: CmsSchemaCacheLimit;
}

export class CmsSchemaCache {
    // Least recently used first.
    private readonly entries = new Map<string, CacheEntry>();
    private totalSize = 0;

    public get(id: string, key: string): GraphQLSchema | undefined {
        const entry = this.entries.get(id);
        if (entry?.key !== key) {
            return undefined;
        }
        this.entries.delete(id);
        this.entries.set(id, entry);
        return entry.schema;
    }

    public set(params: SetParams): void {
        const { id, key, schema, modelCount, limit } = params;
        this.delete(id);

        // A schema without models takes memory too, so it must count towards the limit.
        const size = Math.max(modelCount, 1);
        this.entries.set(id, { key, schema, size });
        this.totalSize += size;

        for (const oldestId of this.entries.keys()) {
            if (limit.allows(this.totalSize) || oldestId === id) {
                return;
            }
            this.delete(oldestId);
        }
    }

    private delete(id: string): void {
        const entry = this.entries.get(id);
        if (!entry) {
            return;
        }
        this.entries.delete(id);
        this.totalSize -= entry.size;
    }
}
