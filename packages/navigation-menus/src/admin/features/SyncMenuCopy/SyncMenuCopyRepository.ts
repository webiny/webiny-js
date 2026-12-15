import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { SyncMenuCopyGateway } from "./abstractions/index.js";
import { SyncMenuCopyRepository as RepositoryAbstraction } from "./abstractions/index.js";

class SyncMenuCopyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: SyncMenuCopyGateway.Interface) {}

    async execute(menuId: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(menuId);
            return Result.ok();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const SyncMenuCopyRepository = RepositoryAbstraction.createImplementation({
    implementation: SyncMenuCopyRepositoryImpl,
    dependencies: [SyncMenuCopyGateway]
});
