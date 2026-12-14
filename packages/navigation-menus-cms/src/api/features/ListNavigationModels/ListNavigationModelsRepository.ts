import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { ListNavigationModelsRepository as RepositoryAbstraction } from "./abstractions.js";

class ListNavigationModelsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly identityContext: IdentityContext.Interface,
        private readonly listModels: ListModelsUseCase.Interface
    ) {}

    async execute(): Promise<Result<CmsModel[], CmsNavigationEntriesError>> {
        try {
            const result = await this.identityContext.withoutAuthorization(() => {
                return this.listModels.execute({ includePrivate: false });
            });
            if (result.isFail()) {
                return Result.fail(new CmsNavigationEntriesError(result.error));
            }

            return Result.ok(result.value.filter(isNavigationModel));
        } catch (error) {
            const cause = error instanceof Error ? error : new Error(String(error));
            const failure = new CmsNavigationEntriesError(cause);
            return Result.fail(failure);
        }
    }
}

export const ListNavigationModelsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListNavigationModelsRepositoryImpl,
    dependencies: [IdentityContext, ListModelsUseCase]
});
