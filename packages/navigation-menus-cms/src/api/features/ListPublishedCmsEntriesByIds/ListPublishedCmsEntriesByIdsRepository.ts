import { Result } from "@webiny/feature/api";
import { forEachWithConcurrency } from "@webiny/utils";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetPublishedEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { NavigationCmsEntryMapper } from "~/api/domain/NavigationCmsEntryMapper.js";
import { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { ListPublishedCmsEntriesByIdsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import type { CmsEntriesByIdsRequest } from "./abstractions/index.js";

const READ_CONCURRENCY = 5;

class ListPublishedCmsEntriesByIdsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly identityContext: IdentityContext.Interface,
        private readonly getPublishedEntriesByIds: GetPublishedEntriesByIdsUseCase.Interface
    ) {}

    async execute(
        requests: CmsEntriesByIdsRequest[]
    ): Promise<Result<NavigationCmsEntry[], CmsNavigationEntriesError>> {
        const nonEmpty = requests.filter(request => {
            return request.entryIds.length > 0 && NavigationModel.isEligible(request.model);
        });
        if (nonEmpty.length === 0) {
            return Result.ok([]);
        }

        try {
            const entries: NavigationCmsEntry[] = [];
            let failure: Error | undefined;

            await this.identityContext.withoutAuthorization(() => {
                return forEachWithConcurrency(nonEmpty, READ_CONCURRENCY, async request => {
                    if (failure) {
                        return;
                    }
                    const result = await this.getPublishedEntriesByIds.execute(
                        request.model,
                        request.entryIds
                    );
                    if (result.isFail()) {
                        failure = failure ?? result.error;
                        return;
                    }
                    for (const entry of result.value) {
                        // Entry ids share a storage partition across models.
                        if (entry.modelId === request.model.modelId) {
                            entries.push(NavigationCmsEntryMapper.fromCmsEntry(entry));
                        }
                    }
                });
            });

            if (failure) {
                return Result.fail(new CmsNavigationEntriesError(failure));
            }
            return Result.ok(entries);
        } catch (error) {
            return Result.fail(CmsNavigationEntriesError.from(error));
        }
    }
}

export const ListPublishedCmsEntriesByIdsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListPublishedCmsEntriesByIdsRepositoryImpl,
    dependencies: [IdentityContext, GetPublishedEntriesByIdsUseCase]
});
