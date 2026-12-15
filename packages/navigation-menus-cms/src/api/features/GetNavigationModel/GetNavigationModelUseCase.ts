import { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { CmsNavigationModelNotFoundError } from "~/api/domain/errors.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { GetNavigationModelRepository } from "./abstractions/index.js";
import { GetNavigationModelUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class GetNavigationModelUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetNavigationModelRepository.Interface) {}

    async execute(modelId: string): Promise<Result<CmsModel, UseCaseAbstraction.Error>> {
        const result = await this.repository.execute(modelId);
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        if (!NavigationModel.isEligible(result.value)) {
            return Result.fail(new CmsNavigationModelNotFoundError(modelId));
        }
        return Result.ok(result.value);
    }
}

export const GetNavigationModelUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetNavigationModelUseCaseImpl,
    dependencies: [GetNavigationModelRepository]
});
