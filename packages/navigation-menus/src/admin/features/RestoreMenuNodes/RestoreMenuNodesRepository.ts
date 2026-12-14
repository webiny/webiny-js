import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { RestoreMenuNodesGateway } from "./abstractions.js";
import { RestoreMenuNodesRepository as RepositoryAbstraction } from "./abstractions.js";
import { type RestoreMenuNodesInput } from "./abstractions.js";

class RestoreMenuNodesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: RestoreMenuNodesGateway.Interface) {}

    async execute(input: RestoreMenuNodesInput): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(input);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const RestoreMenuNodesRepository = RepositoryAbstraction.createImplementation({
    implementation: RestoreMenuNodesRepositoryImpl,
    dependencies: [RestoreMenuNodesGateway]
});
