import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ExperimentsGateway } from "../abstractions.js";
import { PauseExperimentUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches experiments, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class PauseExperimentUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExperimentsGateway.Interface) {}

    async execute(experimentEntryId: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.pauseExperiment(experimentEntryId));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const PauseExperimentUseCase = UseCaseAbstraction.createImplementation({
    implementation: PauseExperimentUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
