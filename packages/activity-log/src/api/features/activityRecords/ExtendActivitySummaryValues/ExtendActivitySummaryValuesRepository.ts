import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { ACTIVITY_RECORD_MODEL_ID } from "~/api/domain/ActivityRecordModel.js";
import { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import { EntryToActivityRecordMapper } from "../EntryToActivityRecordMapper.js";
import type { ActivityRecordValues } from "../EntryToActivityRecordMapper.js";
import { ExtendActivitySummaryValuesRepository as RepositoryAbstraction } from "./abstractions.js";

/**
 * Reads before writing, because a record whose summary has already settled must be left alone. A
 * job that finished while a later save was extending would otherwise be overwritten by values
 * nothing is coming to consume. The read costs one entry fetch per debounced save, still far
 * cheaper than the dispatch it saves.
 */
class ExtendActivitySummaryValuesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModel: GetModelUseCase.Interface,
        private readonly getEntryById: GetEntryByIdUseCase.Interface,
        private readonly updateEntry: UpdateEntryUseCase.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params) {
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
                if (existing.error.code === "Cms/Entry/NotFound") {
                    return Result.ok({ extended: false });
                }

                /*
                 * Anything else is a failed read, not an answer. Reporting it as "did not join"
                 * would detach a save from a run it could have joined on retry.
                 */
                return Result.fail(new ActivityRecordPersistenceError(existing.error));
            }

            const record = EntryToActivityRecordMapper.toRecord(existing.value);

            /*
             * Only a record still waiting for its job may take values. A settled summary, a settled
             * reason, and a record that never held values all have no job coming to clear them.
             */
            if (!record.isSummaryPending()) {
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

            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.ok({ extended: false });
            }

            return Result.fail(new ActivityRecordPersistenceError(result.error));
        } catch (error) {
            return Result.fail(new ActivityRecordPersistenceError(error as Error));
        }
    }
}

export const ExtendActivitySummaryValuesRepository = RepositoryAbstraction.createImplementation({
    implementation: ExtendActivitySummaryValuesRepositoryImpl,
    dependencies: [GetModelUseCase, GetEntryByIdUseCase, UpdateEntryUseCase]
});
