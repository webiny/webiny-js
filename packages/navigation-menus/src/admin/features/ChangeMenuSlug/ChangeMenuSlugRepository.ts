import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ChangeMenuSlugGateway } from "./abstractions/index.js";
import { ChangeMenuSlugRepository as RepositoryAbstraction } from "./abstractions/index.js";

class ChangeMenuSlugRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ChangeMenuSlugGateway.Interface) {}

    async execute(groupId: string, slug: string): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(groupId, slug);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ChangeMenuSlugRepository = RepositoryAbstraction.createImplementation({
    implementation: ChangeMenuSlugRepositoryImpl,
    dependencies: [ChangeMenuSlugGateway]
});
