import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import { UnpublishMenuRepository } from "./abstractions/index.js";
import { UnpublishMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class UnpublishMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: UnpublishMenuRepository.Interface) {}

    async execute(menuId: string, token: MenuEditToken): UseCaseAbstraction.Return {
        return this.repository.execute(menuId, token);
    }
}

export const UnpublishMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: UnpublishMenuUseCaseImpl,
    dependencies: [UnpublishMenuRepository]
});
