import { Result } from "@webiny/feature/api";
import { ListModelsUseCase } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantModelNotFoundError } from "../../domain/errors.js";
import { TenantPersistenceError } from "../../domain/errors.js";
import { GetTenantModelRepository as RepositoryAbstraction } from "./abstractions.js";

/** Reads the Tenant model, with the other models, from the CMS of the scope it's resolved in. */
class GetTenantModelRepository implements RepositoryAbstraction.Interface {
    constructor(private listModelsUseCase: ListModelsUseCase.Interface) {}

    async execute(): Promise<Result<RepositoryAbstraction.Output, RepositoryAbstraction.Error>> {
        const modelsResult = await this.listModelsUseCase.execute({
            includePlugins: true,
            includePrivate: false
        });
        if (modelsResult.isFail()) {
            return Result.fail(new TenantPersistenceError(modelsResult.error));
        }

        const models = modelsResult.value;
        const model = models.find(m => m.modelId === TENANT_MODEL_ID);
        if (!model) {
            return Result.fail(new TenantModelNotFoundError());
        }

        return Result.ok({ model, models });
    }
}

export default RepositoryAbstraction.createImplementation({
    implementation: GetTenantModelRepository,
    dependencies: [ListModelsUseCase]
});
