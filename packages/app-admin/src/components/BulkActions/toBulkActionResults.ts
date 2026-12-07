import type { BaseError, Result } from "@webiny/feature/admin";
import type { Result as BulkActionResult } from "./Worker.js";

/**
 * One item of a bulk action as the results dialog names it: its id and the title its row shows.
 */
export interface BulkActionTarget {
    id: string;
    title: string;
}

interface BulkItem<TError extends BaseError<any>> {
    id: string;
    result: Result<unknown, TError>;
}

export interface BulkActionResultMessages<TError> {
    success: string;
    /** The message of a failed item. Defaults to the error's own message. */
    failure?: (error: TError) => string;
}

/**
 * Maps a `…ByIds` bulk use case's outcome to the results dialog's rows, one per target, in the
 * order of `targets`. The bulk use cases return their items in the order of the ids they were
 * given, so the presenter passes one id per target, in the same order. When the whole run failed,
 * every target is shown as failed with that error.
 *
 * ```ts
 * const outcome = await this.bulkDelete.execute({ ids: redirects.map(r => r.id) });
 * return toBulkActionResults(
 *     redirects.map(r => ({ id: r.id, title: r.redirectFrom })),
 *     outcome,
 *     { success: "Redirect successfully deleted." }
 * );
 * ```
 */
export function toBulkActionResults<TError extends BaseError<any>>(
    targets: BulkActionTarget[],
    outcome: Result<{ items: BulkItem<TError>[] }, BaseError<any>>,
    messages: BulkActionResultMessages<TError>
): BulkActionResult[] {
    if (outcome.isFail()) {
        const error = outcome.error;
        return targets.map(({ id, title }) => ({
            id,
            title,
            status: "failure",
            message: error.message,
            error
        }));
    }

    return outcome.value.items.map(({ result }, index) => {
        const { id, title } = targets[index];
        if (result.isFail()) {
            const message = messages.failure?.(result.error) ?? result.error.message;
            return { id, title, status: "failure", message, error: result.error };
        }
        return { id, title, status: "success", message: messages.success };
    });
}
