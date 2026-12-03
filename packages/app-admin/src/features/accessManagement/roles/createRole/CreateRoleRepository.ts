import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { Role } from "../../types.js";
import { RolesListCache } from "../listRoles/abstractions.js";
import {
    CreateRoleRepository as RepositoryAbstraction,
    CreateRoleGateway,
    type ICreateRoleData
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
        }

        this.cache.addItems([role]);
        return Result.ok(role);
    }
}

export const CreateRoleRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateRoleRepositoryImpl,
    dependencies: [CreateRoleGateway, RolesListCache]
});
