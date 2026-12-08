import { Webiny } from "@webiny/sdk";
import type { CmsSdkConfig } from "./types.js";
import type { CmsEntryValues } from "./types.js";
import type { CmsEntry } from "./types.js";
import type { CmsListResult } from "./types.js";
import type { CmsModelDefinition } from "./types.js";
import type { GetEntryParams } from "./types.js";
import type { ListEntriesParams } from "./types.js";
import type { IContentSdk } from "./types.js";
import { collectRefs } from "./refUtils.js";
import { setAtPath } from "./refUtils.js";

const SYSTEM_FIELDS = ["id", "entryId", "createdOn", "modifiedOn", "savedOn"];
const DEFAULT_FIELDS = [...SYSTEM_FIELDS, "values.*"];

export class LiveSdk implements IContentSdk {
    private webiny: Webiny;
    private preview: boolean;
    private modelCache = new Map<string, CmsModelDefinition>();

    constructor(config: CmsSdkConfig, webiny: Webiny) {
        this.preview = config.preview === true;
        this.webiny = webiny;
    }

    async getModel(modelId: string): Promise<CmsModelDefinition | null> {
        const cached = this.modelCache.get(modelId);
        if (cached) {
            return cached;
        }

        const result = await this.webiny.cms.getModel({ modelId });
        if (result.isFail()) {
            return null;
        }

        const model = result.value as CmsModelDefinition;
        this.modelCache.set(modelId, model);
        return model;
    }

    async getEntry<T extends CmsEntryValues = CmsEntryValues>(
        params: GetEntryParams
    ): Promise<CmsEntry<T> | null> {
        const where = params.entryId.includes("#")
            ? { id: params.entryId }
            : { entryId: params.entryId };

        const result = await this.webiny.cms.getEntry<T>({
            modelId: params.modelId,
            where,
            fields: params.fields ?? DEFAULT_FIELDS,
            preview: this.preview
        });

        if (result.isFail()) {
            return null;
        }

        const entry = result.value as CmsEntry<T>;

        // A projection already selects the referenced values it needs, so there is nothing to resolve.
        if (params.fields) {
            return entry;
        }

        return this.resolveEntryRefs(entry, params.modelId);
    }

    async listEntries<T extends CmsEntryValues = CmsEntryValues>(
        params: ListEntriesParams
    ): Promise<CmsListResult<T>> {
        const result = await this.webiny.cms.listEntries<T>({
            modelId: params.modelId,
            where: params.where,
            sort: params.sort,
            limit: params.limit,
            after: params.after,
            search: params.search,
            fields: params.fields ?? DEFAULT_FIELDS,
            preview: this.preview
        });

        if (result.isFail()) {
            return { data: [], meta: { cursor: null, hasMoreItems: false, totalCount: 0 } };
        }

        return result.value as CmsListResult<T>;
    }

    private async resolveEntryRefs<T extends CmsEntryValues>(
        entry: CmsEntry<T>,
        modelId: string
    ): Promise<CmsEntry<T>> {
        const model = this.modelCache.get(modelId);
        if (!model) {
            return entry;
        }

        const refModels = model.metadata?.refModels;
        if (!refModels || Object.keys(refModels).length === 0) {
            return entry;
        }

        const refs = collectRefs(entry.values, refModels);
        if (refs.length === 0) {
            return entry;
        }

        const uniqueRefs = new Map<string, { id: string; modelId: string }>();
        for (const ref of refs) {
            uniqueRefs.set(ref.id, ref);
        }

        const fetchPromises = Array.from(uniqueRefs.values()).map(async ref => {
            const resolved = await this.getEntry({ modelId: ref.modelId, entryId: ref.id });
            return { id: ref.id, modelId: ref.modelId, resolved };
        });

        const results = await Promise.all(fetchPromises);
        const resolvedMap = new Map<string, CmsEntry | null>();
        for (const { id, resolved } of results) {
            resolvedMap.set(id, resolved);
        }

        const resolvedValues = JSON.parse(JSON.stringify(entry.values)) as Record<string, unknown>;

        for (const ref of refs) {
            const resolved = resolvedMap.get(ref.id);
            if (resolved) {
                setAtPath(resolvedValues, ref.path, { ...resolved, modelId: ref.modelId });
            }
        }

        return { ...entry, values: resolvedValues as T };
    }
}
