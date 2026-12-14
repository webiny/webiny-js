import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { RebuildAllMenusGateway } from "./abstractions.js";
import { RebuildAllMenusRepository as RepositoryAbstraction } from "./abstractions.js";

class RebuildAllMenusRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: RebuildAllMenusGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute();
            return Result.ok();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const RebuildAllMenusRepository = RepositoryAbstraction.createImplementation({
    implementation: RebuildAllMenusRepositoryImpl,
    dependencies: [RebuildAllMenusGateway]
});
