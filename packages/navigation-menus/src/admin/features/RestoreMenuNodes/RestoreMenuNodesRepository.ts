import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { RestoreMenuNodesGateway } from "./abstractions/index.js";
import { RestoreMenuNodesRepository as RepositoryAbstraction } from "./abstractions/index.js";
import type { RestoreMenuNodesInput } from "./abstractions/index.js";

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
