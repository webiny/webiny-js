import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { ActivityEntryAction } from "~/api/domain/types.js";

export interface IRecordEntryActivityParams {
    model: CmsModel;
    /** The entry as it is after the write. */
    entry: CmsEntry;
    action: ActivityEntryAction;
    /**
     * The entry as it was before the write, when the event carries one. Its absence means no
     * changeset, not "everything changed": a publish or a move changes no field values.
     */
    original?: CmsEntry;
    /**
     * Shared by every record one operation produces. Supplied by a handler that records several
     * entries at once, such as a bulk delete; generated per record otherwise.
     */
    correlationId?: string;
}

/**
 * Records one write to a CMS entry: which fields changed, by whom, from where.
 *
 * Never throws and never rejects. Event handlers run inline and awaited inside the CMS write, so a
 * failure here would fail a save that is already stored. `record` returns nothing and swallows
 * every failure after logging it.
 */
export interface IEntryActivityRecorder {
    record(params: IRecordEntryActivityParams): Promise<void>;
}

export const EntryActivityRecorder = createAbstraction<IEntryActivityRecorder>(
    "ActivityLog/EntryActivityRecorder"
);

export namespace EntryActivityRecorder {
    export type Interface = IEntryActivityRecorder;
    export type Params = IRecordEntryActivityParams;
}
