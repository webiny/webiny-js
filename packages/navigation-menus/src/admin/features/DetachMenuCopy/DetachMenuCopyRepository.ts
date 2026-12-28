import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DetachMenuCopyGateway } from "./abstractions/index.js";
import { DetachMenuCopyRepository as RepositoryAbstraction } from "./abstractions/index.js";

class DetachMenuCopyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: DetachMenuCopyGateway.Interface) {}

    async execute(menuId: string, slug: string): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(menuId, slug);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DetachMenuCopyRepository = RepositoryAbstraction.createImplementation({
    implementation: DetachMenuCopyRepositoryImpl,
    dependencies: [DetachMenuCopyGateway]
});
