import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    UpdateMenuGateway,
    UpdateMenuRepository as RepositoryAbstraction,
    type UpdateMenuInput
} from "./abstractions.js";

class UpdateMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: UpdateMenuGateway.Interface) {}

    async execute(input: UpdateMenuInput): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const UpdateMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateMenuRepositoryImpl,
    dependencies: [UpdateMenuGateway]
});
