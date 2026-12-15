import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { StopMenuBuildGateway } from "./abstractions/index.js";
import { StopMenuBuildRepository as RepositoryAbstraction } from "./abstractions/index.js";

class StopMenuBuildRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: StopMenuBuildGateway.Interface) {}

    async execute(menuId: string): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(menuId);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const StopMenuBuildRepository = RepositoryAbstraction.createImplementation({
    implementation: StopMenuBuildRepositoryImpl,
    dependencies: [StopMenuBuildGateway]
});
