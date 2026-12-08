import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { Role } from "../../types.js";
import { RolesListCache } from "../listRoles/abstractions.js";
import { UpdateRoleRepository as RepositoryAbstraction } from "./abstractions.js";
import { UpdateRoleGateway } from "./abstractions.js";
import { type IUpdateRoleData } from "./abstractions.js";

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
            return Result.fail(DomainError.from(error));
        }

        this.cache.updateItems(item => (item.id === role.id ? role : item));
        return Result.ok(role);
    }
}

export const UpdateRoleRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateRoleRepositoryImpl,
    dependencies: [UpdateRoleGateway, RolesListCache]
});
