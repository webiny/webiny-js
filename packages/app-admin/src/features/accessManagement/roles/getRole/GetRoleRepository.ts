import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { RoleNotFoundError } from "~/domain/role/errors.js";
import type { Role } from "../../types.js";
import { GetRoleRepository as RepositoryAbstraction, GetRoleGateway } from "./abstractions.js";

class GetRoleRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: GetRoleGateway.Interface) {}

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

        return Result.ok(role);
    }
}

export const GetRoleRepository = RepositoryAbstraction.createImplementation({
    implementation: GetRoleRepositoryImpl,
    dependencies: [GetRoleGateway]
});
