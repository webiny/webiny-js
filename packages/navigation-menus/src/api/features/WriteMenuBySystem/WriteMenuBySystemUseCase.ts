import { Result } from "@webiny/feature/api";
import {
    WriteMenuBySystemRepository,
    WriteMenuBySystemUseCase as UseCaseAbstraction
} from "./abstractions.js";
import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";

class WriteMenuBySystemUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly validator: MenuTreeValidator.Interface,
        private readonly repository: WriteMenuBySystemRepository.Interface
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

        return this.repository.execute(input);
    }
}

export const WriteMenuBySystemUseCase = UseCaseAbstraction.createImplementation({
    implementation: WriteMenuBySystemUseCaseImpl,
    dependencies: [MenuTreeValidator, WriteMenuBySystemRepository]
});
