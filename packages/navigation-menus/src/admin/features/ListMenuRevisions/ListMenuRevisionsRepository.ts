import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import { ListMenuRevisionsGateway } from "./abstractions/index.js";
import { ListMenuRevisionsRepository as RepositoryAbstraction } from "./abstractions/index.js";

class ListMenuRevisionsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ListMenuRevisionsGateway.Interface) {}

    async execute(menuId: string): RepositoryAbstraction.Return {
        let value: MenuRevisionItem[] | null;
        try {
            value = await this.gateway.execute(menuId);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!value) {
            return Result.fail(new NavigationMenuNotFoundError(menuId));
        }

        return Result.ok(value);
    }
}

export const ListMenuRevisionsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListMenuRevisionsRepositoryImpl,
    dependencies: [ListMenuRevisionsGateway]
});
