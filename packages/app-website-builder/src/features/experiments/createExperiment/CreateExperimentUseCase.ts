import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ExperimentsGateway } from "../abstractions.js";
import type { CreateExperimentInput } from "../types.js";
import { CreateExperimentUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches experiments, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class CreateExperimentUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExperimentsGateway.Interface) {}

    async execute(input: CreateExperimentInput): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.createExperiment(input));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const CreateExperimentUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateExperimentUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
