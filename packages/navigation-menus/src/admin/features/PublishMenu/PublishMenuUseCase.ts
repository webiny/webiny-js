import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import { PublishMenuRepository, PublishMenuUseCase as UseCaseAbstraction } from "./abstractions.js";

class PublishMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: PublishMenuRepository.Interface) {}

    async execute(revisionId: string, token: MenuEditToken): UseCaseAbstraction.Return {
        return this.repository.execute(revisionId, token);
    }
}

export const PublishMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: PublishMenuUseCaseImpl,
    dependencies: [PublishMenuRepository]
});
