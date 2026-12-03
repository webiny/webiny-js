import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { RoleNotFoundError } from "~/domain/role/errors.js";
import type { Role } from "../../types.js";
import { GetRoleGateway } from "../getRole/abstractions.js";
import { RolesListCache } from "../listRoles/abstractions.js";
import { RefreshRoleInCacheRepository as RepositoryAbstraction } from "./abstractions.js";

/**
 * Read back rather than taken from the message, so the role has the same fields as one the admin loads
 * itself. A role the list already has is replaced where it is, so an update does not move its row; a
 * new one is added.
 */
class RefreshRoleInCacheRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: GetRoleGateway.Interface,
        private cache: RolesListCache.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        let role: Role | null;
        try {
            role = await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        if (!role) {
            return Result.fail(new RoleNotFoundError());
        }

        const found = role;
        if (this.cache.getItem(item => item.id === id)) {
            this.cache.updateItems(item => (item.id === id ? found : item));
            return Result.ok();
        }

        this.cache.addItems([found]);
        return Result.ok();
    }
}

export const RefreshRoleInCacheRepository = RepositoryAbstraction.createImplementation({
    implementation: RefreshRoleInCacheRepositoryImpl,
    dependencies: [GetRoleGateway, RolesListCache]
});
