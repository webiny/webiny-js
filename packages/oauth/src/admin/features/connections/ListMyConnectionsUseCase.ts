import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { Connection } from "~/admin/domain/Connection.js";
import { ListMyConnectionsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ConnectionsGateway } from "./abstractions.js";

// Has no repository: it does the repository's job itself.
class ListMyConnectionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ConnectionsGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            const dtos = await this.gateway.listMine();
            return Result.ok(dtos.map(dto => Connection.fromDto(dto)));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListMyConnectionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListMyConnectionsUseCaseImpl,
    dependencies: [ConnectionsGateway]
});
