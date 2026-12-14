import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { RevokeTenantConnectionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ConnectionsGateway } from "./abstractions.js";

class RevokeTenantConnectionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ConnectionsGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.revokeTenant(id));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const RevokeTenantConnectionUseCase = UseCaseAbstraction.createImplementation({
    implementation: RevokeTenantConnectionUseCaseImpl,
    dependencies: [ConnectionsGateway]
});
