import type { BaseError, Result } from "@webiny/feature/admin";
import type { Result as BulkActionResult } from "@webiny/app-admin/components/BulkActions/Worker.js";
import {
    toBulkActionResults as toResults,
    type BulkActionResultMessages
} from "@webiny/app-admin/components/BulkActions/toBulkActionResults.js";
import type { Page } from "~/domain/Page/Page.js";

/**
 * Maps a bulk use case's outcome to the results dialog's rows, one per page, in the order of
 * `pages`. The presenter passes the pages' ids to the use case in the same order.
 */
export function toBulkActionResults<TError extends BaseError<any>>(
    pages: Page[],
    outcome: Result<{ items: { id: string; result: Result<unknown, TError> }[] }, BaseError<any>>,
    messages: BulkActionResultMessages<TError>
): BulkActionResult[] {
    const targets = pages.map(page => ({ id: page.id, title: page.properties.title }));
    return toResults(targets, outcome, messages);
}
