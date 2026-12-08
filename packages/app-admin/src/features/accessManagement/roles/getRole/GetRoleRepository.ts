import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { RoleNotFoundError } from "~/domain/role/errors.js";
import type { Role } from "../../types.js";
import { GetRoleRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetRoleGateway } from "./abstractions.js";

class GetRoleRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: GetRoleGateway.Interface) {}

    async execute(id: string): RepositoryAbstraction.Return {
        let role: Role | null;
        try {
            role = await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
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
