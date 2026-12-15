import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import { LoadMenuEditorGateway } from "./abstractions/index.js";
import { LoadMenuEditorRepository as RepositoryAbstraction } from "./abstractions/index.js";
import type { LoadMenuEditorDto } from "./abstractions/index.js";

class LoadMenuEditorRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: LoadMenuEditorGateway.Interface) {}

    async execute(menuId: string, revision: string): RepositoryAbstraction.Return {
        let value: LoadMenuEditorDto;
        try {
            value = await this.gateway.execute(menuId, revision);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const { menu, copies, buildStatus } = value;
        if (!menu || !copies || !buildStatus) {
            return Result.fail(new NavigationMenuNotFoundError(menuId));
        }

        return Result.ok({ menu, copies: copies.copies, copyRoot: copies.root, buildStatus });
    }
}

export const LoadMenuEditorRepository = RepositoryAbstraction.createImplementation({
    implementation: LoadMenuEditorRepositoryImpl,
    dependencies: [LoadMenuEditorGateway]
});
