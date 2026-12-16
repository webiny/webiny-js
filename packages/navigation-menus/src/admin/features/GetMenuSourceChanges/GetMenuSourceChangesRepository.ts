import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetMenuSourceChangesGateway } from "./abstractions/index.js";
import { GetMenuSourceChangesRepository as RepositoryAbstraction } from "./abstractions/index.js";

class GetMenuSourceChangesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: GetMenuSourceChangesGateway.Interface) {}

    async execute(menuId: string): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(menuId);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const GetMenuSourceChangesRepository = RepositoryAbstraction.createImplementation({
    implementation: GetMenuSourceChangesRepositoryImpl,
    dependencies: [GetMenuSourceChangesGateway]
});
