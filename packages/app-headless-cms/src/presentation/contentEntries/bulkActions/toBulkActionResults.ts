import type { BaseError, Result } from "@webiny/feature/admin";
import type { Result as BulkActionResult } from "@webiny/app-admin/components/BulkActions/Worker.js";
import {
    toBulkActionResults as toResults,
    type BulkActionResultMessages
} from "@webiny/app-admin/components/BulkActions/toBulkActionResults.js";
import type { CmsContentEntry } from "~/types.js";

/**
 * Maps a `…ByIds` bulk use case's outcome to the results dialog's rows, one per entry, in the order
 * of `entries`. The presenter passes one id per entry, in the same order. That id can be the entry
 * id or the revision id: the row always shows the entry's revision id.
 */
export function toBulkActionResults<TError extends BaseError<any>>(
    entries: CmsContentEntry[],
    outcome: Result<{ items: { id: string; result: Result<unknown, TError> }[] }, BaseError<any>>,
    messages: BulkActionResultMessages<TError>
): BulkActionResult[] {
    const targets = entries.map(entry => ({ id: entry.id, title: entry.meta.title }));
    return toResults(targets, outcome, messages);
}
