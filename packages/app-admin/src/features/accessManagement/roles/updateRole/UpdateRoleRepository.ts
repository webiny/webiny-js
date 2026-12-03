import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { Role } from "../../types.js";
import { RolesListCache } from "../listRoles/abstractions.js";
import {
    UpdateRoleRepository as RepositoryAbstraction,
    UpdateRoleGateway,
    type IUpdateRoleData
} from "./abstractions.js";

class UpdateRoleRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: UpdateRoleGateway.Interface,
        private cache: RolesListCache.Interface
    ) {}

    async execute(id: string, data: IUpdateRoleData): RepositoryAbstraction.Return {
        let role: Role;
        try {
            role = await this.gateway.execute(id, data);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        this.cache.updateItems(item => (item.id === role.id ? role : item));
        return Result.ok(role);
    }
}

export const UpdateRoleRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateRoleRepositoryImpl,
    dependencies: [UpdateRoleGateway, RolesListCache]
});
