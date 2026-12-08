import { ListDeletedEntriesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListEntriesUseCase } from "./abstractions.js";
import type { CmsEntryListParams } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";

/**
 * ListDeletedEntriesUseCase - Lists deleted entries for manage API.
 * Delegates to base ListEntriesUseCase with latest: true and wbyDeleted: true filters.
 */
class ListDeletedEntriesUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(private listEntriesUseCase: ListEntriesUseCase.Interface) {}

    async execute<T extends CmsEntryValues>(
        model: CmsModel,
        params?: CmsEntryListParams
    ): UseCaseAbstraction.Return<T> {
        const { where, ...rest } = params || {};

        // Add latest: true and wbyDeleted: true filters
        return await this.listEntriesUseCase.execute<T>(model, {
            ...rest,
            where: {
                ...where,
                latest: true,
                wbyDeleted: true
            }
        });
    }
}

export const ListDeletedEntriesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListDeletedEntriesUseCaseImpl,
    dependencies: [ListEntriesUseCase]
});
