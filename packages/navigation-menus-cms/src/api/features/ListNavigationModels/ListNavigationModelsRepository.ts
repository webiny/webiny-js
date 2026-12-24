import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { ListNavigationModelsRepository as RepositoryAbstraction } from "./abstractions/index.js";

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

            return Result.ok(result.value.filter(model => NavigationModel.isEligible(model)));
        } catch (error) {
            return Result.fail(CmsNavigationEntriesError.from(error));
        }
    }
}

export const ListNavigationModelsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListNavigationModelsRepositoryImpl,
    dependencies: [IdentityContext, ListModelsUseCase]
});
