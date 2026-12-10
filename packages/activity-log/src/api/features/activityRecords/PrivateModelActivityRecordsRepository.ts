import { Result } from "@webiny/feature/api";
import { CmsWhereMapper } from "@webiny/api-headless-cms";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { ACTIVITY_RECORD_MODEL_ID } from "~/api/domain/ActivityRecordModel.js";
import { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import { ActivityRecordReadError } from "~/api/domain/ActivityRecordReadError.js";
import type { ActivityRecordInput } from "~/api/domain/types.js";
import type { ActivityTarget } from "~/api/domain/types.js";
import { ActivityRecordsRepository as RepositoryAbstraction } from "./abstractions.js";
import { EntryToActivityRecordMapper } from "./EntryToActivityRecordMapper.js";
import type { ActivityRecordValues } from "./EntryToActivityRecordMapper.js";
import { RecordSequence } from "./RecordSequence.js";

const DEFAULT_LIMIT = 50;

/**
 * Bounds one `deleteAllForTarget` call to 5 pages of 200, roughly a thousand records.
 *
 * Small on purpose. Each pass costs a full model read on the DynamoDB-only backend, and the caller
 * is a background task that must regain control often enough to check its own timeout. Finishing
 * the job is the task's business, not this method's. The page is large because on that backend a
 * small page buys nothing: the whole model is read either way, so fewer passes means fewer reads.
 */
const MAX_DELETE_PASSES = 5;
const DELETE_PAGE_SIZE = 200;

/**
 * How many deletes run at once. Each is a multi-step CMS operation, so running them one by one
 * spends the task's time waiting on I/O; a small bound keeps the write load on the table modest.
 */
const DELETE_CONCURRENCY = 10;

/**
 * Bounds one `findStaleValues` call to 4 pages of 500, for the same reason as `MAX_DELETE_PASSES`,
 * and with large pages for the same reason too: each pass is a whole-model read on DynamoDB.
 */
const MAX_SCAN_PASSES = 4;
const SCAN_PAGE_SIZE = 500;

const ENTRY_NOT_FOUND = "Cms/Entry/NotFound";

/**
 * Activity records kept one per entry in a private CMS model.
 *
 * A knowingly accepted stopgap, expected to be replaced. Its reads do not paginate at the
 * database: on the DynamoDB-only backend a list loads every entry in the model, then filters,
 * sorts and slices the page in memory, so cost tracks the size of the whole model rather than the
 * page. Nothing above `ActivityRecordsRepository` knows that.
 *
 * Paging is keyset, never the CMS cursor. On DynamoDB that cursor is an offset, which on an
 * append-only log read newest first re-shows a row on nearly every paged read, and it means nothing
 * to another store. This repository mints its own opaque cursor from the last `RecordSequence` it
 * returned, and the next page asks for records strictly below it.
 *
 * The model is read without `withoutAuthorization`. It is private, so access control
 * short-circuits to allowed for every identity. That is what capture needs, because a save by a
 * narrowly-permissioned editor must still produce its record. The other side of it: storage grants
 * no protection at all, so the read API enforces its own permission.
 */
class PrivateModelActivityRecordsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getModel: GetModelUseCase.Interface,
        private whereMapper: CmsWhereMapper.Interface,
        private createEntry: CreateEntryUseCase.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface,
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private updateEntry: UpdateEntryUseCase.Interface,
        private deleteEntry: DeleteEntryUseCase.Interface
    ) {}

    async append(record: ActivityRecordInput) {
        try {
            const modelResult = await this.getModel.execute(ACTIVITY_RECORD_MODEL_ID);

            if (modelResult.isFail()) {
                return Result.fail(new ActivityRecordPersistenceError(modelResult.error));
            }

            const model = modelResult.value;
            const values = EntryToActivityRecordMapper.toValues(record);

            const result = await this.createEntry.execute<ActivityRecordValues>(model, {
                values
            });

            if (result.isFail()) {
                return Result.fail(new ActivityRecordPersistenceError(result.error));
            }

            return Result.ok(EntryToActivityRecordMapper.toRecord(result.value));
        } catch (error) {
            return Result.fail(new ActivityRecordPersistenceError(error as Error));
        }
    }

    async list(params: RepositoryAbstraction.ListParams) {
        try {
            const modelResult = await this.getModel.execute(ACTIVITY_RECORD_MODEL_ID);

            if (modelResult.isFail()) {
                return Result.fail(new ActivityRecordReadError(modelResult.error));
            }

            const model = modelResult.value;
            const where = this.whereForList(params, model);

            const result = await this.listLatestEntries.execute<ActivityRecordValues>(model, {
                where,
                /*
                 * A model field sorts as `values_<fieldId>_<ORDER>`. A bare field id only matches
                 * top-level meta fields, and anything else throws.
                 */
                sort: ["values_sequence_DESC"],
                limit: params.limit ?? DEFAULT_LIMIT
            });

            if (result.isFail()) {
                return Result.fail(new ActivityRecordReadError(result.error));
            }

            const { entries, meta } = result.value;
            const records = entries.map(entry => EntryToActivityRecordMapper.toRecord(entry));

            /*
             * `hasMoreItems` is computed after the keyset filter has excluded everything already
             * seen, so it answers "is there another page" correctly. A cursor is returned only
             * then: the DynamoDB backend emits one regardless, which would cost a full model read
             * per empty page for a caller that follows it.
             */
            const last = entries.at(-1);
            let cursor: string | null = null;

            if (meta.hasMoreItems && last) {
                cursor = RecordSequence.of(last.values.sequence).toCursor();
            }

            return Result.ok({ records, cursor, hasMore: meta.hasMoreItems });
        } catch (error) {
            return Result.fail(new ActivityRecordReadError(error as Error));
        }
    }

    /**
     * Each pass re-reads the first page rather than following a cursor, because deleting the page
     * just read shifts what a cursor would point at. A failed delete returns instead of being
     * swallowed, so the loop cannot spin on a record it will never remove, and the pass budget
     * bounds the chunk even if an eventually consistent backend keeps returning deleted records.
     */
    async deleteAllForTarget(target: ActivityTarget) {
        try {
            const modelResult = await this.getModel.execute(ACTIVITY_RECORD_MODEL_ID);

            if (modelResult.isFail()) {
                return Result.fail(new ActivityRecordPersistenceError(modelResult.error));
            }

            const model = modelResult.value;
            let deleted = 0;

            for (let pass = 0; pass < MAX_DELETE_PASSES; pass++) {
                const page = await this.list({ target, limit: DELETE_PAGE_SIZE });

                if (page.isFail()) {
                    return Result.fail(new ActivityRecordPersistenceError(page.error));
                }

                if (page.value.records.length === 0) {
                    return Result.ok({ finished: true, deleted });
                }

                const { records } = page.value;

                for (let start = 0; start < records.length; start += DELETE_CONCURRENCY) {
                    const chunk = records.slice(start, start + DELETE_CONCURRENCY);

                    const outcomes = await Promise.all(
                        chunk.map(record => {
                            return this.deleteEntry.execute(model, record.id, {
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
                        if (outcome.error.code !== ENTRY_NOT_FOUND) {
                            return Result.fail(new ActivityRecordPersistenceError(outcome.error));
                        }
                    }
                }
            }

            return Result.ok({ finished: false, deleted });
        } catch (error) {
            return Result.fail(new ActivityRecordPersistenceError(error as Error));
        }
    }

    /**
     * Writes the summary and clears the values in one update.
     *
     * Only the summary fields are sent, and the update merges into the stored values, so `sequence`
     * is untouched and the record keeps its place under the cursor. A missing record is success:
     * the entry may have been purged while the job ran.
     */
    async settleSummary(params: RepositoryAbstraction.SettleSummaryParams) {
        try {
            const modelResult = await this.getModel.execute(ACTIVITY_RECORD_MODEL_ID);

            if (modelResult.isFail()) {
                return Result.fail(new ActivityRecordPersistenceError(modelResult.error));
            }

            const model = modelResult.value;

            const values: Partial<ActivityRecordValues> = {
                summary: params.summary ?? null,
                summaryKind: params.kind ?? null,
                summaryReason: params.reason ?? null,
                // The obligation: content values must not outlive the job that consumed them.
                summaryValues: null,
                summaryValuesWrittenOn: null,
                summaryTaskId: null
            };

            // Omitted leaves run membership alone; `null` detaches the record from its run.
            if (params.runId !== undefined) {
                values.summaryRunId = params.runId;
            }

            /*
             * Validation is skipped: the record carries no draft state a validation pass could
             * have anything to say about, and the sweep performs this write in bulk.
             */
            const result = await this.updateEntry.execute<Partial<ActivityRecordValues>>(
                model,
                params.recordId,
                { values },
                { skipValidation: true }
            );

            if (result.isOk() || result.error.code === ENTRY_NOT_FOUND) {
                return Result.ok();
            }

            return Result.fail(new ActivityRecordPersistenceError(result.error));
        } catch (error) {
            return Result.fail(new ActivityRecordPersistenceError(error as Error));
        }
    }

    /**
     * Reads before writing, because a record whose summary has already settled must be left
     * alone. A job that finished while a later save was extending would otherwise be overwritten
     * by values nothing is coming to consume. The read costs one entry fetch per debounced save,
     * still far cheaper than the dispatch it saves.
     */
    async extendSummaryValues(params: RepositoryAbstraction.ExtendValuesParams) {
        try {
            const modelResult = await this.getModel.execute(ACTIVITY_RECORD_MODEL_ID);

            if (modelResult.isFail()) {
                return Result.fail(new ActivityRecordPersistenceError(modelResult.error));
            }

            const model = modelResult.value;

            const existing = await this.getEntryById.execute<ActivityRecordValues>(
                model,
                params.recordId
            );

            if (existing.isFail()) {
                // Gone, or never existed: not an error, but the caller must know it did not join.
                if (existing.error.code === ENTRY_NOT_FOUND) {
                    return Result.ok({ extended: false });
                }

                /*
                 * Anything else is a failed read, not an answer. Reporting it as "did not join"
                 * would detach a save from a run it could have joined on retry.
                 */
                return Result.fail(new ActivityRecordPersistenceError(existing.error));
            }

            const record = EntryToActivityRecordMapper.toRecord(existing.value);

            if (record.summary) {
                return Result.ok({ extended: false });
            }

            const result = await this.updateEntry.execute<Partial<ActivityRecordValues>>(
                model,
                params.recordId,
                { values: { summaryValues: params.values } },
                { skipValidation: true }
            );

            if (result.isOk()) {
                return Result.ok({ extended: true });
            }

            if (result.error.code === ENTRY_NOT_FOUND) {
                return Result.ok({ extended: false });
            }

            return Result.fail(new ActivityRecordPersistenceError(result.error));
        } catch (error) {
            return Result.fail(new ActivityRecordPersistenceError(error as Error));
        }
    }

    /**
     * Scans in sequence order and applies the age test in memory, stopping once the caller's limit
     * is filled or the passes run out.
     *
     * The age test is not in the query: a `summaryValuesWrittenOn_lt` filter also matches records
     * where the field is unset, which is almost all of them, and backend null ordering is not
     * something to rely on.
     *
     * The most expensive operation in the feature. There is no index on the values timestamp, so
     * each pass inherits the whole-model read on DynamoDB; tolerable only because the sweep runs on
     * a schedule rather than in a request. It is the query worth improving in a replacement store.
     */
    async findStaleValues(params: RepositoryAbstraction.StaleValuesParams) {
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

            for (let pass = 0; pass < MAX_SCAN_PASSES && stale.length < limit; pass++) {
                const where = this.whereForScan(after, model);

                const result = await this.listLatestEntries.execute<ActivityRecordValues>(model, {
                    where,
                    sort: ["values_sequence_ASC"],
                    limit: SCAN_PAGE_SIZE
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

                if (entries.length < SCAN_PAGE_SIZE) {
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

    /*
     * Model fields are filtered under `where.values`, not at the top level, so the flat filter goes
     * through `CmsWhereMapper` with the model's own fields. Keys at the top level would match
     * nothing and fail silently.
     */
    private whereForList(
        params: RepositoryAbstraction.ListParams,
        model: CmsModel
    ): CmsEntryListWhere | undefined {
        const input: Record<string, string> = {
            targetType: params.target.type,
            targetId: params.target.id
        };

        if (params.revision) {
            input.revision = params.revision;
        }

        if (params.actorId) {
            input.actorId = params.actorId;
        }

        const after = RecordSequence.fromCursor(params.cursor);

        // Strictly below the last record returned, which keeps paging stable while records arrive.
        if (after) {
            input.sequence_lt = after.value;
        }

        return this.whereMapper.map({ fields: model.fields, input });
    }

    private whereForScan(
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

export const PrivateModelActivityRecordsRepository = RepositoryAbstraction.createImplementation({
    implementation: PrivateModelActivityRecordsRepositoryImpl,
    dependencies: [
        GetModelUseCase,
        CmsWhereMapper,
        CreateEntryUseCase,
        GetEntryByIdUseCase,
        ListLatestEntriesUseCase,
        UpdateEntryUseCase,
        DeleteEntryUseCase
    ]
});
