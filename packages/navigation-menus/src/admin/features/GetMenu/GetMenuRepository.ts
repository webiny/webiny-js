import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import { GetMenuGateway } from "./abstractions/index.js";
import { GetMenuRepository as RepositoryAbstraction } from "./abstractions/index.js";

class GetMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: GetMenuGateway.Interface) {}

    async execute(menuId: string, revision: string): RepositoryAbstraction.Return {
        let value: MenuDetails | null;
        try {
            value = await this.gateway.execute(menuId, revision);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!value) {
            return Result.fail(new NavigationMenuNotFoundError(menuId));
        }

        return Result.ok(value);
    }
}

export const GetMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: GetMenuRepositoryImpl,
    dependencies: [GetMenuGateway]
});
