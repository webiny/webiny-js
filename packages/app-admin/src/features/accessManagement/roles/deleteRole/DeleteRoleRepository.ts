import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { RolesListCache } from "../listRoles/abstractions.js";
import { DeleteRoleRepository as RepositoryAbstraction } from "./abstractions.js";
import { DeleteRoleGateway } from "./abstractions.js";

class DeleteRoleRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: DeleteRoleGateway.Interface,
        private cache: RolesListCache.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.removeItems(item => item.id === id);
        return Result.ok();
    }
}

export const DeleteRoleRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteRoleRepositoryImpl,
    dependencies: [DeleteRoleGateway, RolesListCache]
});
