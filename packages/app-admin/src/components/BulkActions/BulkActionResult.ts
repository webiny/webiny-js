import type { BaseError } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { Result as IBulkActionResult } from "./Worker.js";

/**
 * One item of a bulk action as the results dialog names it: its id and the title its row shows.
 */
export interface BulkActionTarget {
    id: string;
    title: string;
}

export interface BulkActionResultMessages<TError> {
    success: string;
    /** The message of a failed item. Defaults to the error's own message. */
    failure?: (error: TError) => string;
}

interface BulkOutcomeItem<TError extends BaseError<any>> {
    id: string;
    result: Result<unknown, TError>;
}

/**
 * One row of the bulk action results dialog: the item's title, whether it succeeded, and on failure
 * the error from its `Result`, with its `code` and `data` intact.
 */
export class BulkActionResult implements IBulkActionResult {
    /** The message of a target the bulk use case returned no item for. */
    static readonly NO_RESULT = "The bulk action returned no result for this item.";

    private constructor(
        readonly id: string,
        readonly title: string,
        readonly status: "success" | "failure",
        readonly message: string,
        readonly error?: BaseError<any>
    ) {}

    /**
     * The rows for a `…ByIds` bulk use case's outcome, one per target, in the order of `targets`.
     * Each target gets the item with its `id`, wherever that item sits in the outcome, so a
     * decorator that reorders or rebuilds the items can't show one item's result under another's
     * title. A target with no item is shown as failed. When the whole run failed, every target is
     * shown as failed with that error.
     *
     * ```ts
     * const outcome = await this.bulkDelete.execute({ ids: redirects.map(r => r.id) });
     * return BulkActionResult.fromOutcome(
     *     redirects.map(r => ({ id: r.id, title: r.redirectFrom })),
     *     outcome,
     *     { success: "Redirect successfully deleted." }
     * );
     * ```
     */
    static fromOutcome<TError extends BaseError<any>>(
        targets: BulkActionTarget[],
        outcome: Result<BulkOutcomeItem<TError>[], BaseError<any>>,
        messages: BulkActionResultMessages<TError>
    ): BulkActionResult[] {
        if (outcome.isFail()) {
            const error = outcome.error;
            return targets.map(
                ({ id, title }) => new BulkActionResult(id, title, "failure", error.message, error)
            );
        }

        const resultsById = new Map(outcome.value.map(item => [item.id, item.result]));

        return targets.map(({ id, title }) => {
            const result = resultsById.get(id);
            if (!result) {
                return new BulkActionResult(id, title, "failure", BulkActionResult.NO_RESULT);
            }
            if (result.isFail()) {
                const message = messages.failure?.(result.error) ?? result.error.message;
                return new BulkActionResult(id, title, "failure", message, result.error);
            }
            return new BulkActionResult(id, title, "success", messages.success);
        });
    }
}
