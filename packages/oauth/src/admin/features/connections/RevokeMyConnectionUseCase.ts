import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { RevokeMyConnectionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ConnectionsGateway } from "./abstractions.js";

class RevokeMyConnectionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ConnectionsGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.revokeMine(id));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const RevokeMyConnectionUseCase = UseCaseAbstraction.createImplementation({
    implementation: RevokeMyConnectionUseCaseImpl,
    dependencies: [ConnectionsGateway]
});
