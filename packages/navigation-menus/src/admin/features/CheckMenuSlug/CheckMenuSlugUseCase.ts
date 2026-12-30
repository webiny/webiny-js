import { CheckMenuSlugRepository } from "./abstractions/index.js";
import { CheckMenuSlugUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class CheckMenuSlugUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: CheckMenuSlugRepository.Interface) {}

    async execute(slug: string, groupId?: string): UseCaseAbstraction.Return {
        return this.repository.execute(slug, groupId);
    }
}

export const CheckMenuSlugUseCase = UseCaseAbstraction.createImplementation({
    implementation: CheckMenuSlugUseCaseImpl,
    dependencies: [CheckMenuSlugRepository]
});
