import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    CreateMenuGateway,
    CreateMenuRepository as RepositoryAbstraction,
    type CreateMenuInput
} from "./abstractions.js";

class CreateMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: CreateMenuGateway.Interface) {}

    async execute(input: CreateMenuInput): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const CreateMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateMenuRepositoryImpl,
    dependencies: [CreateMenuGateway]
});
