import { Result } from "@webiny/feature/api";
import {
    ListMenuRevisionsRepository,
    ListMenuRevisionsUseCase as UseCaseAbstraction
} from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";

class ListMenuRevisionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly repository: ListMenuRevisionsRepository.Interface
    ) {}

    async execute(
        menuId: string
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const result = await this.repository.execute(menuId);
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        return Result.ok(result.value);
    }
}

export const ListMenuRevisionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListMenuRevisionsUseCaseImpl,
    dependencies: [NavigationMenuPermissions, ListMenuRevisionsRepository]
});
