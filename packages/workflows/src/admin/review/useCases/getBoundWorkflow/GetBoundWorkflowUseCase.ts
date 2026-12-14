import { Result } from "@webiny/feature/admin";
import { ReviewWorkflowNotFoundError } from "~/admin/domain/review/errors.js";
import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { GetBoundWorkflowUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetBoundWorkflowUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const result = await this.repository.listWorkflows(params.namespace);
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        // The workflow that binds the namespace (R351).
        const workflow = result.value.find(item => item.namespaces.includes(params.namespace));
        if (!workflow) {
            return Result.fail(new ReviewWorkflowNotFoundError({ model: params.namespace }));
        }
        return Result.ok(workflow);
    }
}

export const GetBoundWorkflowUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetBoundWorkflowUseCaseImpl,
    dependencies: [ReviewRepository]
});
