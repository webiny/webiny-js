import type { CopiedRecord } from "@webiny/api-core/domain/tenancy/CopiedRecord.js";
import { CopiedRecords } from "@webiny/api-core-sql";
import { CMS_MODELS } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { ModelCache } from "@webiny/api-headless-cms/features/contentModel/shared/abstractions.js";
import { ModelsFetcher } from "@webiny/api-headless-cms/features/contentModel/shared/abstractions.js";
import { ModelStorageSync } from "@webiny/api-headless-cms/features/modelStorageSync/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { ScopeRegistry } from "~/features/scopes/abstractions.js";
import { SearchIndexer } from "~/features/search/abstractions.js";
import { ChangedModelsSync as Abstraction } from "./abstractions.js";

/* How long a part may start new batches. */
const PART_MS = 5000;
const REINDEX_BATCH = 500;

/* Plain JSON. */
interface Place {
    /* The last model that is finished. */
    after: string | null;
    /* What the next one is at. `null` when it hasn't started. */
    at: ModelPlace | null;
}

interface ModelPlace {
    /*
     * - `reindex`: builds the search rows of all its entries.
     * - `sync`: finishes what else the change of the model has left to do.
     */
    step: "reindex" | "sync";
    cursor: string | null;
}

class ChangedModelsSyncImpl implements Abstraction.Interface {
    public constructor(
        private readonly copied: CopiedRecords.Interface,
        private readonly modelsFetcher: ModelsFetcher.Interface,
        private readonly modelCache: ModelCache.Interface,
        private readonly scopes: ScopeRegistry.Interface,
        private readonly indexer: SearchIndexer.Interface,
        private readonly sync: ModelStorageSync.Interface
    ) {}

    public async runPart({ round, after }: Abstraction.Params): Abstraction.Return {
        const place: Place = after === null ? { after, at: null } : JSON.parse(after);
        const [record] = await this.copied.listCarriedOver(CMS_MODELS, {
            round,
            after: place.after,
            limit: 1
        });
        if (record === undefined) {
            return { next: null };
        }
        const at = await this.runModelPart(record, place.at);
        const next: Place = at === null ? { after: record.key, at } : { ...place, at };
        return { next: JSON.stringify(next) };
    }

    /* Answers where to go on, or `null` when the model is finished. */
    private async runModelPart(
        record: CopiedRecord,
        from: ModelPlace | null
    ): Promise<ModelPlace | null> {
        const model = await this.findModel(record.key);
        if (!model) {
            // As when a model is deleted here: one with the same id can be created later.
            await this.scopes.clear({ modelId: record.key });
            return null;
        }
        // Entries can come before their model, or before a change to it that was made during the copy or
        // a round. They got no search rows then, or none of a new field's values, and `sync` alone
        // doesn't read the entries of a model from the admin.
        const { step, cursor } = from ?? { step: "reindex", cursor: null };
        if (step === "reindex") {
            this.scopes.forget(model);
            const params = { after: cursor, limit: REINDEX_BATCH };
            const result = await this.indexer.reindexEntries(model, params);
            return { step: result.cursor === null ? "sync" : "reindex", cursor: result.cursor };
        }
        const result = await this.sync.run(model, { cursor, deadline: Date.now() + PART_MS });
        return result.done ? null : { step, cursor: result.cursor };
    }

    private async findModel(modelId: string): Promise<CmsModel | undefined> {
        this.modelCache.clear();
        const models = await this.modelsFetcher.fetchAll();
        if (models.isFail()) {
            throw models.error;
        }
        return models.value.find(model => model.modelId === modelId);
    }
}

export const ChangedModelsSync = Abstraction.createImplementation({
    implementation: ChangedModelsSyncImpl,
    dependencies: [
        CopiedRecords,
        ModelsFetcher,
        ModelCache,
        ScopeRegistry,
        SearchIndexer,
        ModelStorageSync
    ]
});
