import { Result } from "@webiny/feature/api";
import { DeleteExperimentUseCase as UseCaseAbstraction } from "./abstractions/DeleteExperimentUseCase.js";
import { DeleteExperimentRepository } from "./abstractions/DeleteExperimentRepository.js";
import { GetExperimentByIdRepository } from "~/features/experiments/GetExperimentById/abstractions/GetExperimentByIdRepository.js";
import { WbPermissions } from "~/features/permissions/abstractions.js";
import { ExperimentNotAuthorizedError } from "~/domain/experiment/errors.js";

class DeleteExperimentUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private permissions: WbPermissions.Interface,
        private getExperimentById: GetExperimentByIdRepository.Interface,
        private repository: DeleteExperimentRepository.Interface
    ) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const hasPermission = await this.permissions.canDelete("page");
        if (!hasPermission) {
            return Result.fail(new ExperimentNotAuthorizedError());
        }

        const experimentResult = await this.getExperimentById.execute(params.id);
        if (experimentResult.isFail()) {
            return Result.fail(experimentResult.error);
        }

        const canDeleteExperiment = await this.permissions.canDelete(
            "page",
            experimentResult.value
        );
        if (!canDeleteExperiment) {
            return Result.fail(new ExperimentNotAuthorizedError());
        }

        return this.repository.execute(params);
    }
}

export const DeleteExperimentUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteExperimentUseCaseImpl,
    dependencies: [WbPermissions, GetExperimentByIdRepository, DeleteExperimentRepository]
});
