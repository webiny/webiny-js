import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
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
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListVariantsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListVariantsUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
