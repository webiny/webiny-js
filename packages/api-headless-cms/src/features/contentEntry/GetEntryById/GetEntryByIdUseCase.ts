import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetEntriesByIdsUseCase } from "../GetEntriesByIds/abstractions.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

/**
 * GetEntryByIdUseCase - Gets a single entry by ID.
 * Delegates to GetEntriesByIdsUseCase and returns the first entry.
 */
class GetEntryByIdUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(private getEntriesByIdsUseCase: GetEntriesByIdsUseCase.Interface) {}

    async execute<T extends CmsEntryValues>(
        model: CmsModel,
        id: string
    ): Promise<Result<CmsEntry<T>, UseCaseAbstraction.Error>> {
        const result = await this.getEntriesByIdsUseCase.execute<T>(model, [id]);

        if (result.isFail()) {
            return Result.fail(result.error);
        }

        const entries = result.value;
        const entry = entries[0];

        if (!entry) {
            return Result.fail(new EntryNotFoundError(id));
        }

        return Result.ok(entry);
    }
}

export const GetEntryByIdUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetEntryByIdUseCaseImpl,
    dependencies: [GetEntriesByIdsUseCase]
});
