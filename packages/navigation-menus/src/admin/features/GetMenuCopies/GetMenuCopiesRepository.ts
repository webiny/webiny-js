import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import { GetMenuCopiesGateway } from "./abstractions/index.js";
import { GetMenuCopiesRepository as RepositoryAbstraction } from "./abstractions/index.js";

class GetMenuCopiesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: GetMenuCopiesGateway.Interface) {}

    async execute(menuId: string): RepositoryAbstraction.Return {
        let value: MenuCopiesData | null;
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

export const GetMenuCopiesRepository = RepositoryAbstraction.createImplementation({
    implementation: GetMenuCopiesRepositoryImpl,
    dependencies: [GetMenuCopiesGateway]
});
