import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ListConnectionEndpointsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ConnectionsGateway } from "./abstractions.js";

class ListConnectionEndpointsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ConnectionsGateway.Interface) {}

    async execute() {
        try {
            return Result.ok(await this.gateway.listEndpoints());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListConnectionEndpointsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListConnectionEndpointsUseCaseImpl,
    dependencies: [ConnectionsGateway]
});
