import { ChangeMenuSlugRepository } from "./abstractions/index.js";
import { ChangeMenuSlugUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class ChangeMenuSlugUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ChangeMenuSlugRepository.Interface) {}

    async execute(groupId: string, slug: string): UseCaseAbstraction.Return {
        return this.repository.execute(groupId, slug);
    }
}

export const ChangeMenuSlugUseCase = UseCaseAbstraction.createImplementation({
    implementation: ChangeMenuSlugUseCaseImpl,
    dependencies: [ChangeMenuSlugRepository]
});
