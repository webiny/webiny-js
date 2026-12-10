import { createAbstraction } from "@webiny/feature/api";
import type { Changeset } from "~/api/domain/Changeset.js";
import type { ModelFields } from "~/api/domain/ModelFields.js";

/** An entry's values as storage holds them. Either side may be missing, which reads as empty. */
export type EntryValues = Record<string, unknown> | null | undefined;

export interface IEntryDifferParams {
    fields: ModelFields;
    before: EntryValues;
    after: EntryValues;
    /** Changes past this many are rolled up; defaults to `Changeset.DEFAULT_MAX_ENTRIES`. */
    maxEntries?: number;
}

/**
 * Compares two revisions of an entry and reports which fields changed: paths, labels and
 * structural operations, never a value.
 */
export interface IEntryDiffer {
    diff(params: IEntryDifferParams): Changeset;
}

export const EntryDiffer = createAbstraction<IEntryDiffer>("ActivityLog/EntryDiffer");

export namespace EntryDiffer {
    export type Interface = IEntryDiffer;
    export type Params = IEntryDifferParams;
    export type Values = EntryValues;
}
