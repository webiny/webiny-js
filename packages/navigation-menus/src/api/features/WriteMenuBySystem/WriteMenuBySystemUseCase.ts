import { Result } from "@webiny/feature/api";
import { WriteMenuBySystemUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateMenuRepository } from "~/api/features/UpdateMenu/abstractions/index.js";
import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";

class WriteMenuBySystemUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly validator: MenuTreeValidator.Interface,
        private readonly repository: UpdateMenuRepository.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<NavigationMenu, UseCaseAbstraction.Error>> {
        if (input.content) {
            const issues = await this.validator.execute({
                tree: input.content.tree,
                mode: "system"
            });
            if (issues.length > 0) {
                return Result.fail(new NavigationMenuValidationError(issues));
            }
        }

        // The repository checks `base` against the latest revision it reads for the write.
        return this.repository.execute({
            menuId: input.menuId,
            tree: input.content?.tree,
            systemStamp: input.systemStamp,
            base: input.content?.base
        });
    }
}

export const WriteMenuBySystemUseCase = UseCaseAbstraction.createImplementation({
    implementation: WriteMenuBySystemUseCaseImpl,
    dependencies: [MenuTreeValidator, UpdateMenuRepository]
});
