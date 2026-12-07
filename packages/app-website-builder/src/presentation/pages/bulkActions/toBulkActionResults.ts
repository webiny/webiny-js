import type { BaseError, Result } from "@webiny/feature/admin";
import type { Result as BulkActionResult } from "@webiny/app-admin/components/BulkActions/Worker.js";
import type { Page } from "~/domain/Page/Page.js";

interface BulkItem<TError extends BaseError<any>> {
    id: string;
    result: Result<unknown, TError>;
}

interface Messages<TError> {
    success: string;
    /** The message of a failed page. Defaults to the error's own message. */
    failure?: (error: TError) => string;
}

/**
 * Maps a bulk use case's outcome to the results dialog's rows, one per page, in the order of
 * `pages`. When the whole run failed, every page is shown as failed with that error.
 */
export function toBulkActionResults<TError extends BaseError<any>>(
    pages: Page[],
    outcome: Result<{ items: BulkItem<TError>[] }, BaseError<any>>,
    messages: Messages<TError>
): BulkActionResult[] {
    if (outcome.isFail()) {
        const error = outcome.error;
        return pages.map(page => ({
            id: page.id,
            title: page.properties.title,
            status: "failure",
            message: error.message,
            error
        }));
    }

    const titles = new Map(pages.map(page => [page.id, page.properties.title]));

    return outcome.value.items.map(({ id, result }) => {
        const title = titles.get(id) ?? id;
        if (result.isFail()) {
            const message = messages.failure?.(result.error) ?? result.error.message;
            return { id, title, status: "failure", message, error: result.error };
        }
        return { id, title, status: "success", message: messages.success };
    });
}
