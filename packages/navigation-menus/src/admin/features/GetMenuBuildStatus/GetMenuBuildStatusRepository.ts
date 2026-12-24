import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import { GetMenuBuildStatusGateway } from "./abstractions/index.js";
import { GetMenuBuildStatusRepository as RepositoryAbstraction } from "./abstractions/index.js";

class GetMenuBuildStatusRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: GetMenuBuildStatusGateway.Interface) {}

    async execute(menuId: string): RepositoryAbstraction.Return {
        let value: MenuBuildStatus | null;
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

export const GetMenuBuildStatusRepository = RepositoryAbstraction.createImplementation({
    implementation: GetMenuBuildStatusRepositoryImpl,
    dependencies: [GetMenuBuildStatusGateway]
});
