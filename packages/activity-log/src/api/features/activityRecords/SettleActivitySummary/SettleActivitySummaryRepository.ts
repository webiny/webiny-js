import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { ACTIVITY_RECORD_MODEL_ID } from "~/api/domain/ActivityRecordModel.js";
import { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import type { ActivityRecordValues } from "../EntryToActivityRecordMapper.js";
import { SettleActivitySummaryRepository as RepositoryAbstraction } from "./abstractions.js";

/**
 * Writes the summary and clears the values in one update of the private model's entry.
 *
 * Only the summary fields are sent, and the update merges into the stored values, so `sequence` is
 * untouched and the record keeps its place under the cursor. A missing record is success: the
 * entry may have been purged while the job ran.
 */
class SettleActivitySummaryRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModel: GetModelUseCase.Interface,
        private readonly updateEntry: UpdateEntryUseCase.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params) {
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

            if (result.isOk() || result.error.code === "Cms/Entry/NotFound") {
                return Result.ok();
            }

            return Result.fail(new ActivityRecordPersistenceError(result.error));
        } catch (error) {
            return Result.fail(new ActivityRecordPersistenceError(error as Error));
        }
    }
}

export const SettleActivitySummaryRepository = RepositoryAbstraction.createImplementation({
    implementation: SettleActivitySummaryRepositoryImpl,
    dependencies: [GetModelUseCase, UpdateEntryUseCase]
});
