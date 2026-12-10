import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    ChangeMenuSlugGateway,
    ChangeMenuSlugRepository as RepositoryAbstraction
} from "./abstractions.js";

class ChangeMenuSlugRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ChangeMenuSlugGateway.Interface) {}

    async execute(groupId: string, slug: string): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(groupId, slug));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ChangeMenuSlugRepository = RepositoryAbstraction.createImplementation({
    implementation: ChangeMenuSlugRepositoryImpl,
    dependencies: [ChangeMenuSlugGateway]
});
