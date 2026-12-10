import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { CreateMenuCopyInput } from "./abstractions.js";
import {
    CreateMenuCopyGateway,
    CreateMenuCopyRepository as RepositoryAbstraction
} from "./abstractions.js";

class CreateMenuCopyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: CreateMenuCopyGateway.Interface) {}

    async execute(input: CreateMenuCopyInput): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const CreateMenuCopyRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateMenuCopyRepositoryImpl,
    dependencies: [CreateMenuCopyGateway]
});
