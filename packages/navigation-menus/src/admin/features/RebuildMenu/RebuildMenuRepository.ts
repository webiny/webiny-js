import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    RebuildMenuGateway,
    RebuildMenuRepository as RepositoryAbstraction
} from "./abstractions.js";

class RebuildMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: RebuildMenuGateway.Interface) {}

    async execute(menuId: string): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(menuId));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const RebuildMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: RebuildMenuRepositoryImpl,
    dependencies: [RebuildMenuGateway]
});
