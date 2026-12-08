import { Result } from "@webiny/feature/api";
import { GetEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetEntriesByIdsRepository } from "./abstractions.js";
import { AccessControl } from "~/features/shared/abstractions.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import { filterAccessibleEntries } from "~/features/contentEntry/shared/entryOwnerAccess.js";

/**
 * GetEntriesByIdsUseCase - Orchestrates fetching entries by IDs with access control.
 *
 * Responsibilities:
 * - Apply access control
 * - Delegate to repository for data fetching
 */
class GetEntriesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(
        private repository: GetEntriesByIdsRepository.Interface,
        private accessControl: AccessControl.Interface
    ) {}

    async execute<T extends CmsEntryValues>(
        model: CmsModel,
        ids: string[]
    ): Promise<Result<CmsEntry<T>[], UseCaseAbstraction.Error>> {
        // Check access control
        const canAccess = await this.accessControl.canAccessEntry({ model });
        if (!canAccess) {
            return Result.fail(EntryNotAuthorizedError.fromModel(model));
        }

        // Delegate to repository
        const result = await this.repository.execute<T>(model, ids);

        if (result.isFail()) {
            return Result.fail(result.error);
        }

        // Drop entries the identity is not allowed to access (e.g. "own entries only").
        const entries = await filterAccessibleEntries(this.accessControl, model, result.value);

        return Result.ok(entries);
    }
}

export const GetEntriesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetEntriesByIdsUseCaseImpl,
    dependencies: [GetEntriesByIdsRepository, AccessControl]
});
