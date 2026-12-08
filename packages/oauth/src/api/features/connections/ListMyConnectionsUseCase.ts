import { Result } from "@webiny/feature/api";
import { ConsentingUser } from "~/api/features/consent/abstractions.js";
import { ListGrantsUseCase } from "~/api/features/grants/listGrants/index.js";
import { ConnectionsRepository } from "./abstractions.js";
import { ListMyConnectionsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListMyConnectionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private listGrants: ListGrantsUseCase.Interface,
        private connections: ConnectionsRepository.Interface
    ) {}

    async execute() {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }

        const grants = await this.listGrants.execute({ identityId: user.value.identity.id });
        if (grants.isFail()) {
            return Result.fail(grants.error);
        }
        return this.connections.describe(grants.value);
    }
}

export const ListMyConnectionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListMyConnectionsUseCaseImpl,
    dependencies: [ConsentingUser, ListGrantsUseCase, ConnectionsRepository]
});
