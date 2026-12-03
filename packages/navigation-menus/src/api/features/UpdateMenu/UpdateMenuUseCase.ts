import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { UpdateMenuRepository, UpdateMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateMenuInputSchema } from "./schema.js";
import { NavigationMenuAfterUpdateEvent } from "./events.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions.js";
import { StaleMenuGuard } from "~/api/features/StaleMenuGuard/abstractions.js";
import {
    NavigationMenuNotAuthorizedError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";
import { collectWatchIds } from "~/api/domain/watchIds.js";
import { createMenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";

class UpdateMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly guard: StaleMenuGuard.Interface,
        private readonly validator: MenuTreeValidator.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly repository: UpdateMenuRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<NavigationMenuWriteResult, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canEdit("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = UpdateMenuInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const { menuId, token, settings } = parsed.data;
        const title = parsed.data.title ?? undefined;
        const tree = (parsed.data.tree ?? undefined) as NavigationMenuNode[] | undefined;
        if (title === undefined && tree === undefined && settings === undefined) {
            return Result.fail(new NavigationMenuValidationError("Nothing to update."));
        }

        const currentResult = await this.getMenu.execute({ menuId });
        if (currentResult.isFail()) {
            return Result.fail(currentResult.error);
        }
        const { menu: original, token: current, publishedRevisionId } = currentResult.value;

        const guardResult = this.guard.check(current, token);
        if (guardResult.isFail()) {
            return Result.fail(guardResult.error);
        }

        if (tree) {
            const issues = await this.validator.execute({
                tree,
                previousTree: original.tree,
                mode: "editor"
            });
            if (issues.length > 0) {
                return Result.fail(new NavigationMenuValidationError(issues));
            }
        }

        const menuResult = await this.repository.execute({ menuId, title, tree, settings });
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }
        const menu = menuResult.value;

        if (tree) {
            const editorWatchIds = collectWatchIds(tree, type => this.nodeTypes.get(type));
            const settingsResult = await this.settingsRecords.update(menuId, { editorWatchIds });
            if (settingsResult.isFail()) {
                return Result.fail(settingsResult.error);
            }
        }

        await this.eventPublisher.publish(new NavigationMenuAfterUpdateEvent({ menu, original }));

        return Result.ok({ menu, token: createMenuEditToken(menu, publishedRevisionId) });
    }
}

export const UpdateMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateMenuUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        GetMenuRepository,
        StaleMenuGuard,
        MenuTreeValidator,
        NodeTypeRegistry,
        MenuSettingsRecordRepository,
        UpdateMenuRepository,
        EventPublisher
    ]
});
