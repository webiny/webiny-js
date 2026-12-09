import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { Connection } from "~/admin/domain/Connection.js";
import { ListTenantConnectionsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ConnectionsGateway } from "./abstractions.js";

// Has no repository: it does the repository's job itself.
class ListTenantConnectionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ConnectionsGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            const dtos = await this.gateway.listTenant();
            return Result.ok(dtos.map(dto => Connection.fromDto(dto)));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListTenantConnectionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListTenantConnectionsUseCaseImpl,
    dependencies: [ConnectionsGateway]
});
