import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { PreviewMenuCopyGateway } from "./abstractions/index.js";
import { PreviewMenuCopyRepository as RepositoryAbstraction } from "./abstractions/index.js";

class PreviewMenuCopyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: PreviewMenuCopyGateway.Interface) {}

    async execute(menuId: string, language: string): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(menuId, language);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const PreviewMenuCopyRepository = RepositoryAbstraction.createImplementation({
    implementation: PreviewMenuCopyRepositoryImpl,
    dependencies: [PreviewMenuCopyGateway]
});
