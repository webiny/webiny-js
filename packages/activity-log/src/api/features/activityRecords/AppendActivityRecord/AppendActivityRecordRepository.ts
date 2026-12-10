import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { ACTIVITY_RECORD_MODEL_ID } from "~/api/domain/ActivityRecordModel.js";
import { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import type { ActivityRecordInput } from "~/api/domain/types.js";
import { EntryToActivityRecordMapper } from "../EntryToActivityRecordMapper.js";
import type { ActivityRecordValues } from "../EntryToActivityRecordMapper.js";
import { AppendActivityRecordRepository as RepositoryAbstraction } from "./abstractions.js";

/**
 * Stores the record as one entry of the private model.
 *
 * The model is read without `withoutAuthorization`. It is private, so access control
 * short-circuits to allowed for every identity. That is what capture needs, because a save by a
 * narrowly-permissioned editor must still produce its record.
 */
class AppendActivityRecordRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModel: GetModelUseCase.Interface,
        private readonly createEntry: CreateEntryUseCase.Interface
    ) {}

    async execute(record: ActivityRecordInput) {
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
}

export const AppendActivityRecordRepository = RepositoryAbstraction.createImplementation({
    implementation: AppendActivityRecordRepositoryImpl,
    dependencies: [GetModelUseCase, CreateEntryUseCase]
});
