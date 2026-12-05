import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ExperimentsGateway } from "../abstractions.js";
import type { UpdateExperimentInput } from "../types.js";
import { UpdateExperimentUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches experiments, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class UpdateExperimentUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExperimentsGateway.Interface) {}

    async execute(id: string, input: UpdateExperimentInput): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.updateExperiment(id, input));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const UpdateExperimentUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateExperimentUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
