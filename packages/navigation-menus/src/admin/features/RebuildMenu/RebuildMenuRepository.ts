import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { RebuildMenuGateway } from "./abstractions/index.js";
import { RebuildMenuRepository as RepositoryAbstraction } from "./abstractions/index.js";

class RebuildMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: RebuildMenuGateway.Interface) {}

    async execute(menuId: string): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(menuId);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const RebuildMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: RebuildMenuRepositoryImpl,
    dependencies: [RebuildMenuGateway]
});
