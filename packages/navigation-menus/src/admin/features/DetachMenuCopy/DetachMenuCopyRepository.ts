import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    DetachMenuCopyGateway,
    DetachMenuCopyRepository as RepositoryAbstraction
} from "./abstractions.js";

class DetachMenuCopyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: DetachMenuCopyGateway.Interface) {}

    async execute(menuId: string, slug: string): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(menuId, slug));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DetachMenuCopyRepository = RepositoryAbstraction.createImplementation({
    implementation: DetachMenuCopyRepositoryImpl,
    dependencies: [DetachMenuCopyGateway]
});
