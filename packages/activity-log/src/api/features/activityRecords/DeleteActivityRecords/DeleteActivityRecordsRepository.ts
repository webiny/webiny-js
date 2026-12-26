import { Result } from "@webiny/feature/api";
import { CmsWhereMapper } from "@webiny/api-headless-cms";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { ACTIVITY_RECORD_MODEL_ID } from "~/api/domain/ActivityRecordModel.js";
import { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import type { ActivityRecordValues } from "../EntryToActivityRecordMapper.js";
import { DeleteActivityRecordsRepository as RepositoryAbstraction } from "./abstractions.js";

/**
 * Bounds one call to 5 pages of 200, roughly a thousand records.
 *
 * Small on purpose. Each pass costs a full model read on the DynamoDB-only backend, and the caller
 * is a background task that must regain control often enough to check its own timeout. Finishing
 * the job is the task's business, not this repository's. The page is large because on that backend
 * a small page buys nothing: the whole model is read either way, so fewer passes means fewer reads.
 */
const MAX_PASSES = 5;
const PAGE_SIZE = 200;

/**
 * How many deletes run at once. Each is a multi-step CMS operation, so running them one by one
 * spends the task's time waiting on I/O; a small bound keeps the write load on the table modest.
 */
const CONCURRENCY = 10;

/**
 * Deletes targets' records from the private model.
 *
 * One read serves every target passed in: the page is filtered by `targetId_in`, so a bulk delete
 * of many entries costs a read per page of their combined records, not one per entry.
 *
 * Each pass re-reads the first page rather than following a cursor, because deleting the page just
 * read shifts what a cursor would point at. A failed delete returns instead of being swallowed, so
 * the loop cannot spin on a record it will never remove, and the pass budget bounds the chunk even
 * if an eventually consistent backend keeps returning deleted records. The pass that empties the
 * last page ends the call, so targets that fit in one page cost one read, not a second one that
 * only confirms they are empty.
 */
class DeleteActivityRecordsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModel: GetModelUseCase.Interface,
        private readonly whereMapper: CmsWhereMapper.Interface,
        private readonly listLatestEntries: ListLatestEntriesUseCase.Interface,
        private readonly deleteEntry: DeleteEntryUseCase.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params) {
        if (params.ids.length === 0) {
            return Result.ok({ finished: true, deleted: 0 });
        }

        try {
            const modelResult = await this.getModel.execute(ACTIVITY_RECORD_MODEL_ID);

            if (modelResult.isFail()) {
                return Result.fail(new ActivityRecordPersistenceError(modelResult.error));
            }

            const model = modelResult.value;
            const where = this.whereFor(params, model);
            let deleted = 0;

            for (let pass = 0; pass < MAX_PASSES; pass++) {
                const page = await this.listLatestEntries.execute<ActivityRecordValues>(model, {
                    where,
                    sort: ["values_sequence_ASC"],
                    limit: PAGE_SIZE
                });

                if (page.isFail()) {
                    return Result.fail(new ActivityRecordPersistenceError(page.error));
                }

                const { entries, meta } = page.value;

                if (entries.length === 0) {
                    return Result.ok({ finished: true, deleted });
                }

                for (let start = 0; start < entries.length; start += CONCURRENCY) {
                    const chunk = entries.slice(start, start + CONCURRENCY);

                    const outcomes = await Promise.all(
                        chunk.map(entry => {
                            return this.deleteEntry.execute(model, entry.id, {
                                permanently: true
                            });
                        })
                    );

                    for (const outcome of outcomes) {
                        if (outcome.isOk()) {
                            deleted++;
                            continue;
                        }

                        // Already gone is the outcome we wanted: an earlier call stopped part-way.
                        if (outcome.error.code !== "Cms/Entry/NotFound") {
                            return Result.fail(new ActivityRecordPersistenceError(outcome.error));
                        }
                    }
                }

                /*
                 * The page said nothing lies past it, and everything on it is now gone. Listing
                 * again only to see an empty page would cost another whole-model read.
                 */
                if (!meta.hasMoreItems) {
                    return Result.ok({ finished: true, deleted });
                }
            }

            return Result.ok({ finished: false, deleted });
        } catch (error) {
            return Result.fail(new ActivityRecordPersistenceError(error as Error));
        }
    }

    private whereFor(
        params: RepositoryAbstraction.Params,
        model: CmsModel
    ): CmsEntryListWhere | undefined {
        const input = {
            targetType: params.type,
            targetId_in: params.ids
        };

        return this.whereMapper.map({ fields: model.fields, input });
    }
}

export const DeleteActivityRecordsRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteActivityRecordsRepositoryImpl,
    dependencies: [GetModelUseCase, CmsWhereMapper, ListLatestEntriesUseCase, DeleteEntryUseCase]
});
