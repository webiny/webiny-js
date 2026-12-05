import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { RolesListCache } from "../listRoles/abstractions.js";
import {
    DeleteRoleRepository as RepositoryAbstraction,
    DeleteRoleGateway
} from "./abstractions.js";

class DeleteRoleRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: DeleteRoleGateway.Interface,
        private cache: RolesListCache.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        this.cache.removeItems(item => item.id === id);
        return Result.ok();
    }
}

export const DeleteRoleRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteRoleRepositoryImpl,
    dependencies: [DeleteRoleGateway, RolesListCache]
});
