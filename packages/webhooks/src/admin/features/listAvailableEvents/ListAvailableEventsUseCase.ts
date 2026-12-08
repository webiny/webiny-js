import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListAvailableEventsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListAvailableEventsGateway } from "./abstractions.js";

class ListAvailableEventsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: ListAvailableEventsGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListAvailableEventsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListAvailableEventsUseCaseImpl,
    dependencies: [ListAvailableEventsGateway]
});
