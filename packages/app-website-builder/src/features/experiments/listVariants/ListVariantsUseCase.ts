import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ExperimentsGateway } from "../abstractions.js";
import { ListVariantsUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches experiments, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class ListVariantsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExperimentsGateway.Interface) {}

    async execute(experimentId: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.listVariants(experimentId));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ListVariantsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListVariantsUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
