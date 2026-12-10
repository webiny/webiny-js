import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    RestoreMenuNodesGateway,
    RestoreMenuNodesRepository as RepositoryAbstraction,
    type RestoreMenuNodesInput
} from "./abstractions.js";

class RestoreMenuNodesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: RestoreMenuNodesGateway.Interface) {}

    async execute(input: RestoreMenuNodesInput): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const RestoreMenuNodesRepository = RepositoryAbstraction.createImplementation({
    implementation: RestoreMenuNodesRepositoryImpl,
    dependencies: [RestoreMenuNodesGateway]
});
