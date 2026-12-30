import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CreateMenuGateway } from "./abstractions/index.js";
import { CreateMenuRepository as RepositoryAbstraction } from "./abstractions/index.js";
import type { CreateMenuInput } from "./abstractions/index.js";

class CreateMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: CreateMenuGateway.Interface) {}

    async execute(input: CreateMenuInput): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(input);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const CreateMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateMenuRepositoryImpl,
    dependencies: [CreateMenuGateway]
});
