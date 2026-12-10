import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    PreviewMenuCopyGateway,
    PreviewMenuCopyRepository as RepositoryAbstraction
} from "./abstractions.js";

class PreviewMenuCopyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: PreviewMenuCopyGateway.Interface) {}

    async execute(menuId: string, language: string): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(menuId, language));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const PreviewMenuCopyRepository = RepositoryAbstraction.createImplementation({
    implementation: PreviewMenuCopyRepositoryImpl,
    dependencies: [PreviewMenuCopyGateway]
});
