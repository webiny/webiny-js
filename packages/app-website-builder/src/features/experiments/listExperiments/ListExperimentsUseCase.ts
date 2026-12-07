import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ExperimentsGateway } from "../abstractions.js";
import { ListExperimentsUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches experiments, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class ListExperimentsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExperimentsGateway.Interface) {}

    async execute(pageEntryId: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.listExperiments(pageEntryId));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListExperimentsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListExperimentsUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
