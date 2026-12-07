import type { BaseError, Result } from "@webiny/feature/admin";
import type { Result as BulkActionResult } from "@webiny/app-admin/components/BulkActions/Worker.js";
import type { CmsContentEntry } from "~/types.js";

interface BulkItem<TError extends BaseError<any>> {
    id: string;
    result: Result<unknown, TError>;
}

interface Messages<TError> {
    success: string;
    /** The message of a failed entry. Defaults to the error's own message. */
    failure?: (error: TError) => string;
}

/**
 * Maps a `…ByIds` bulk use case's outcome to the results dialog's rows, one per entry, in the order
 * of `entries`. The use case returns its items in the order of the ids it was given, so the
 * presenter passes one id per entry, in the same order. That id can be the entry id or the
 * revision id: the row always shows the entry's revision id. When the whole run failed, every entry
 * is shown as failed with that error.
 */
export function toBulkActionResults<TError extends BaseError<any>>(
    entries: CmsContentEntry[],
    outcome: Result<{ items: BulkItem<TError>[] }, BaseError<any>>,
    messages: Messages<TError>
): BulkActionResult[] {
    if (outcome.isFail()) {
        const error = outcome.error;
        return entries.map(entry => ({
            id: entry.id,
            title: entry.meta.title,
            status: "failure",
            message: error.message,
            error
        }));
    }

    return outcome.value.items.map(({ result }, index) => {
        const entry = entries[index];
        const id = entry.id;
        const title = entry.meta.title;
        if (result.isFail()) {
            const message = messages.failure?.(result.error) ?? result.error.message;
            return { id, title, status: "failure", message, error: result.error };
        }
        return { id, title, status: "success", message: messages.success };
    });
}
