import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { Role } from "../../types.js";
import { RolesListCache } from "../listRoles/abstractions.js";
import { CreateRoleRepository as RepositoryAbstraction } from "./abstractions.js";
import { CreateRoleGateway } from "./abstractions.js";
import { type ICreateRoleData } from "./abstractions.js";

class CreateRoleRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: CreateRoleGateway.Interface,
        private cache: RolesListCache.Interface
    ) {}

    async execute(data: ICreateRoleData): RepositoryAbstraction.Return {
        let role: Role;
        try {
            role = await this.gateway.execute(data);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.addItems([role]);
        return Result.ok(role);
    }
}

export const CreateRoleRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateRoleRepositoryImpl,
    dependencies: [CreateRoleGateway, RolesListCache]
});
