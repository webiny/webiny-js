import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    GetMenuSourceChangesGateway,
    GetMenuSourceChangesRepository as RepositoryAbstraction
} from "./abstractions.js";

class GetMenuSourceChangesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: GetMenuSourceChangesGateway.Interface) {}

    async execute(menuId: string): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(menuId));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const GetMenuSourceChangesRepository = RepositoryAbstraction.createImplementation({
    implementation: GetMenuSourceChangesRepositoryImpl,
    dependencies: [GetMenuSourceChangesGateway]
});
