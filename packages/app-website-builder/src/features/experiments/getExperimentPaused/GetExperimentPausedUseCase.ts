import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ExperimentsGateway } from "../abstractions.js";
import { GetExperimentPausedUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches experiments, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class GetExperimentPausedUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExperimentsGateway.Interface) {}

    async execute(experimentEntryId: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.getExperimentPaused(experimentEntryId));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const GetExperimentPausedUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetExperimentPausedUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
