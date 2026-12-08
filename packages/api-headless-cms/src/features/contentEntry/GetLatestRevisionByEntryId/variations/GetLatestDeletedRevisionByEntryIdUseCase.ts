import { Result } from "@webiny/feature/api";
import { GetLatestDeletedRevisionByEntryIdUseCase as UseCaseAbstraction } from "../abstractions.js";
import { GetLatestRevisionByEntryIdBaseUseCase } from "../abstractions.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import type { CmsEntryStorageOperationsGetLatestRevisionParams } from "~/types/index.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

/**
 * Returns deleted entry only.
 *
 * Composes the base use case and filters to only deleted entries.
 * Returns null if the entry doesn't exist or is not deleted (wbyDeleted !== true).
 */
class GetLatestDeletedRevisionByEntryIdUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(private baseUseCase: GetLatestRevisionByEntryIdBaseUseCase.Interface) {}

    async execute<T extends CmsEntryValues>(
        model: CmsModel,
        params: CmsEntryStorageOperationsGetLatestRevisionParams
    ): Promise<Result<CmsEntry<T>, UseCaseAbstraction.Error>> {
        const result = await this.baseUseCase.execute<T>(model, params);

        if (result.isFail()) {
            return result;
        }

        const entry = result.value;

        // Return null if entry doesn't exist or is NOT deleted
        if (!entry || !entry.wbyDeleted) {
            return Result.fail(new EntryNotFoundError(params.id));
        }

        return Result.ok(entry);
    }
}

export const GetLatestDeletedRevisionByEntryIdUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetLatestDeletedRevisionByEntryIdUseCaseImpl,
    dependencies: [GetLatestRevisionByEntryIdBaseUseCase]
});
