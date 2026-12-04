import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ExperimentsGateway } from "../abstractions.js";
import { ResumeExperimentUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches experiments, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class ResumeExperimentUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExperimentsGateway.Interface) {}

    async execute(experimentEntryId: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.resumeExperiment(experimentEntryId));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ResumeExperimentUseCase = UseCaseAbstraction.createImplementation({
    implementation: ResumeExperimentUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
