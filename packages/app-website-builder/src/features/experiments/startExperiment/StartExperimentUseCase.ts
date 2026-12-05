import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ExperimentsGateway } from "../abstractions.js";
import { StartExperimentUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches experiments, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class StartExperimentUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExperimentsGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.startExperiment(id));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const StartExperimentUseCase = UseCaseAbstraction.createImplementation({
    implementation: StartExperimentUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
