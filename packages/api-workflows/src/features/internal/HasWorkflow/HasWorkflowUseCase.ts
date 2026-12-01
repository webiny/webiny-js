import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ListWorkflowsRepository } from "~/features/workflow/ListWorkflows/index.js";
import { HasWorkflowUseCase as UseCase } from "./abstractions.js";

class HasWorkflowUseCaseImpl implements UseCase.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private repository: ListWorkflowsRepository.Interface
    ) {}

    async execute(app: string): UseCase.Return {
        // The answer must not depend on who asks, so the read runs without authorization.
        const result = await this.identityContext.withoutAuthorization(() => {
            return this.repository.execute({ where: { app }, limit: 1 });
        });
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        return Result.ok(result.value.items.length > 0);
    }
}

export const HasWorkflowUseCase = UseCase.createImplementation({
    implementation: HasWorkflowUseCaseImpl,
    dependencies: [IdentityContext, ListWorkflowsRepository]
});
