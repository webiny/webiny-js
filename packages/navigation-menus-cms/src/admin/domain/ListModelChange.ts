import { LIST_DEFAULT_SORT_DIRECTION } from "./listDefaultSort.js";
import { LIST_DEFAULT_SORT_FIELD } from "./listDefaultSort.js";
import { StoredModelId } from "./StoredModelId.js";

const DEFAULT_SORT = `${LIST_DEFAULT_SORT_FIELD}_${LIST_DEFAULT_SORT_DIRECTION}`;

/**
 * A `cmsEntryList` node's data after picking a model: the new `modelId`, the default sort and no
 * `where` (the old model's conditions do not apply); the rest is kept.
 */
export class ListModelChange {
    private constructor(
        private readonly data: Record<string, unknown>,
        private readonly modelId: string
    ) {}

    static from(data: Record<string, unknown>, modelId: string): ListModelChange {
        return new ListModelChange(data, modelId);
    }

    /** The full next data; the same `data` when the model is the stored one. */
    next(): Record<string, unknown> {
        const stored = StoredModelId.from(this.data).toString();
        if (stored === this.modelId) {
            return this.data;
        }
        const next: Record<string, unknown> = {
            ...this.data,
            modelId: this.modelId,
            sort: [DEFAULT_SORT]
        };
        delete next.where;
        return next;
    }
}
