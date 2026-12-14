import { Result } from "@webiny/feature/api";
import { PreviewMenuCopyUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { MenuCopyPreview } from "./abstractions.js";
import { CreateMenuCopyInputSchema } from "~/api/features/CreateMenuCopy/schema.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { PrepareMenuCopy } from "~/api/features/PrepareMenuCopy/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import { countTranslationFlags } from "~/api/domain/translationFlags.js";
import { MenuTree } from "~/api/domain/MenuTree.js";

/** A dry run of CreateMenuCopyUseCase: the same read, map and clone steps, nothing is written. */
class PreviewMenuCopyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly prepareMenuCopy: PrepareMenuCopy.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<MenuCopyPreview, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = CreateMenuCopyInputSchema.pick({ menuId: true, language: true }).safeParse(
            input
        );
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const { menuId, language } = parsed.data;

        const preparedResult = await this.prepareMenuCopy.execute({ menuId, language });
        if (preparedResult.isFail()) {
            return Result.fail(preparedResult.error);
        }
        const { sourceTree, takenBy, mapped: mappedData, tree } = preparedResult.value;

        const mapped = MenuTree.flatten(sourceTree).filter(
            node =>
                this.nodeTypes.get(node.type)?.languageAware &&
                mappedData.get(node.id) !== null &&
                mappedData.get(node.id) !== undefined
        ).length;

        return Result.ok({ ...countTranslationFlags(tree), mapped, languageTaken: !!takenBy });
    }
}

export const PreviewMenuCopyUseCase = UseCaseAbstraction.createImplementation({
    implementation: PreviewMenuCopyUseCaseImpl,
    dependencies: [NavigationMenuPermissions, PrepareMenuCopy, NodeTypeRegistry]
});
