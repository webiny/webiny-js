import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { UpdateMenuGateway } from "./abstractions/index.js";
import { UpdateMenuRepository as RepositoryAbstraction } from "./abstractions/index.js";
import type { UpdateMenuInput } from "./abstractions/index.js";

class UpdateMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: UpdateMenuGateway.Interface) {}

    async execute(input: UpdateMenuInput): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(input);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const UpdateMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateMenuRepositoryImpl,
    dependencies: [UpdateMenuGateway]
});
