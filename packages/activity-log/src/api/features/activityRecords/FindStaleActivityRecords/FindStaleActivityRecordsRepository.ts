import { Result } from "@webiny/feature/api";
import { CmsWhereMapper } from "@webiny/api-headless-cms";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { ACTIVITY_RECORD_MODEL_ID } from "~/api/domain/ActivityRecordModel.js";
import { ActivityRecordReadError } from "~/api/domain/ActivityRecordReadError.js";
import { EntryToActivityRecordMapper } from "../EntryToActivityRecordMapper.js";
import type { ActivityRecordValues } from "../EntryToActivityRecordMapper.js";
import { RecordSequence } from "../RecordSequence.js";
import { FindStaleActivityRecordsRepository as RepositoryAbstraction } from "./abstractions.js";

const DEFAULT_LIMIT = 50;

/**
 * Bounds one call to 4 pages of 500. Small on purpose: each pass is a whole-model read on the
 * DynamoDB-only backend, and the caller is a background task that must regain control often enough
 * to check its own timeout. The pages are large for the same reason: the whole model is read
 * either way, so fewer passes means fewer reads.
 */
const MAX_PASSES = 4;
const PAGE_SIZE = 500;

/**
 * Scans the private model in sequence order and applies the age test in memory, stopping once the
 * caller's limit is filled or the passes run out.
 *
 * The age test is not in the query: a `summaryValuesWrittenOn_lt` filter also matches records
 * where the field is unset, which is almost all of them, and backend null ordering is not
 * something to rely on.
 *
 * The most expensive operation in the feature. There is no index on the values timestamp, so each
 * pass inherits the whole-model read on DynamoDB; tolerable only because the sweep runs on a
 * schedule rather than in a request. It is the query worth improving in a replacement store.
 */
class FindStaleActivityRecordsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModel: GetModelUseCase.Interface,
        private readonly whereMapper: CmsWhereMapper.Interface,
        private readonly listLatestEntries: ListLatestEntriesUseCase.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params) {
        try {
            const modelResult = await this.getModel.execute(ACTIVITY_RECORD_MODEL_ID);

            if (modelResult.isFail()) {
                return Result.fail(new ActivityRecordReadError(modelResult.error));
            }

            const model = modelResult.value;
            const limit = params.limit ?? DEFAULT_LIMIT;
            const stale: ActivityRecord[] = [];

            /*
             * Resumed from the caller's cursor. Restarting every call would rescan the same oldest
             * pages forever, because settled records stay where they are.
             */
            let after = RecordSequence.fromCursor(params.after);
            let reachedEnd = false;

            for (let pass = 0; pass < MAX_PASSES && stale.length < limit; pass++) {
                const where = this.whereAfter(after, model);

                const result = await this.listLatestEntries.execute<ActivityRecordValues>(model, {
                    where,
                    sort: ["values_sequence_ASC"],
                    limit: PAGE_SIZE
                });

                if (result.isFail()) {
                    return Result.fail(new ActivityRecordReadError(result.error));
                }

                const { entries } = result.value;

                for (const entry of entries) {
                    if (stale.length >= limit) {
                        break;
                    }

                    /*
                     * Advanced per entry, not per page: a batch that fills mid-page must resume at
                     * the record it stopped on, or the rest of that page is skipped.
                     */
                    after = RecordSequence.of(entry.values.sequence);

                    /*
                     * Almost every record has settled and carries no values timestamp, so the
                     * cheap check on the raw entry skips mapping them. The age test itself stays
                     * with the record.
                     */
                    if (!entry.values.summaryValuesWrittenOn) {
                        continue;
                    }

                    const record = EntryToActivityRecordMapper.toRecord(entry);

                    if (record.holdsValuesWrittenBefore(params.writtenBefore)) {
                        stale.push(record);
                    }
                }

                if (stale.length >= limit) {
                    break;
                }

                if (entries.length < PAGE_SIZE) {
                    reachedEnd = true;
                    break;
                }
            }

            /*
             * A null cursor is the only claim that the whole model has been seen, so it is made
             * only where the data ran out: not when this call hit its own bound, and not when it
             * filled the batch it was asked for.
             */
            let cursor: string | null = null;

            if (!reachedEnd && after) {
                cursor = after.toCursor();
            }

            return Result.ok({ records: stale, cursor });
        } catch (error) {
            return Result.fail(new ActivityRecordReadError(error as Error));
        }
    }

    private whereAfter(
        after: RecordSequence | null,
        model: CmsModel
    ): CmsEntryListWhere | undefined {
        const input: Record<string, string> = {};

        if (after) {
            input.sequence_gt = after.value;
        }

        return this.whereMapper.map({ fields: model.fields, input });
    }
}

export const FindStaleActivityRecordsRepository = RepositoryAbstraction.createImplementation({
    implementation: FindStaleActivityRecordsRepositoryImpl,
    dependencies: [GetModelUseCase, CmsWhereMapper, ListLatestEntriesUseCase]
});
