import { Result } from "@webiny/feature/api";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries";
import { ListLockRecordsRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListLockRecordsInput } from "./abstractions.js";
import { ListLockRecordsOutput } from "./abstractions.js";
import { RecordLockingConfig } from "~/domain/abstractions.js";
import { RecordLockingModelProvider } from "~/domain/abstractions.js";
import { LockRecord } from "~/domain/LockRecord.js";
import type { LockRecordValues } from "~/domain/types.js";
import { LockRecordPersistenceError } from "~/domain/errors.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms";
import { convertWhereCondition } from "~/utils/convertWhereCondition.js";

class ListLockRecordsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private modelProvider: RecordLockingModelProvider.Interface,
        private config: RecordLockingConfig.Interface,
        private listEntries: ListLatestEntriesUseCase.Interface,
        private cmsWhereMapper: CmsWhereMapper.Interface
    ) {}

    async execute(
        input?: ListLockRecordsInput
    ): Promise<Result<ListLockRecordsOutput, RepositoryAbstraction.Error>> {
        try {
            const model = await this.modelProvider.get();

            const params = {
                ...input,
                where: this.cmsWhereMapper.map({
                    input: convertWhereCondition(input?.where),
                    fields: model.fields
                })
            };

            const result = await this.listEntries.execute<LockRecordValues>(model, params);

            if (result.isFail()) {
                return Result.fail(new LockRecordPersistenceError(result.error));
            }

            const { entries, meta } = result.value;

            const items = entries.map(entry => new LockRecord(entry, this.config.timeout));

            return Result.ok({
                items,
                meta
            });
        } catch (error) {
            return Result.fail(new LockRecordPersistenceError(error as Error));
        }
    }
}

export const ListLockRecordsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListLockRecordsRepositoryImpl,
    dependencies: [
        RecordLockingModelProvider,
        RecordLockingConfig,
        ListLatestEntriesUseCase,
        CmsWhereMapper
    ]
});
