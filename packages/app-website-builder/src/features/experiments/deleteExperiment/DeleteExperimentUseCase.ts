import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ExperimentsGateway } from "../abstractions.js";
import { DeleteExperimentUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches experiments, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class DeleteExperimentUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExperimentsGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.deleteExperiment(id));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DeleteExperimentUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteExperimentUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
