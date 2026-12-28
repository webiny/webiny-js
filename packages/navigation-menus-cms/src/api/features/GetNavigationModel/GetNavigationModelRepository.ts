import { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CMS_MODEL_NOT_FOUND } from "~/api/domain/cmsErrorCodes.js";
import { CmsNavigationModelNotFoundError } from "~/api/domain/errors.js";
import { GetNavigationModelRepository as RepositoryAbstraction } from "./abstractions/index.js";
import type { GetNavigationModelUseCase } from "./abstractions/index.js";

class GetNavigationModelRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly getModel: GetModelUseCase.Interface) {}

    async execute(modelId: string): Promise<Result<CmsModel, GetNavigationModelUseCase.Error>> {
        const result = await this.getModel.execute(modelId);
        if (result.isFail()) {
            if (result.error.code === CMS_MODEL_NOT_FOUND) {
                return Result.fail(new CmsNavigationModelNotFoundError(modelId));
            }
            return Result.fail(result.error);
        }
        return Result.ok(result.value);
    }
}

export const GetNavigationModelRepository = RepositoryAbstraction.createImplementation({
    implementation: GetNavigationModelRepositoryImpl,
    dependencies: [GetModelUseCase]
});
