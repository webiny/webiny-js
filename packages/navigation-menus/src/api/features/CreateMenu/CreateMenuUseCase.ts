import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { CreateMenuRepository, CreateMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateMenuInputSchema } from "./schema.js";
import { NavigationMenuAfterCreateEvent } from "./events.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import {
    NavigationMenuNotAuthorizedError,
    NavigationMenuSlugTakenError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";
import { flattenNodes } from "~/api/domain/tree.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";

class CreateMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly validator: MenuTreeValidator.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly repository: CreateMenuRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<NavigationMenu, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canCreate("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = CreateMenuInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }

        const { title, slug } = parsed.data;
        const language = parsed.data.language || undefined;
        const tree = (parsed.data.tree ?? []) as NavigationMenuNode[];

        const issues = await this.validator.execute({ tree, mode: "editor" });
        if (issues.length > 0) {
            return Result.fail(new NavigationMenuValidationError(issues));
        }

        const existing = await this.groups.findBySlug(slug);
        if (existing.isFail()) {
            return Result.fail(existing.error);
        }
        if (existing.value) {
            return Result.fail(new NavigationMenuSlugTakenError(slug));
        }

        const menuResult = await this.repository.execute({ title, language, tree });
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }
        const menu = menuResult.value;

        const groupResult = await this.groups.create({
            groupId: menu.menuId,
            rootMenuId: menu.menuId,
            slug
        });
        if (groupResult.isFail()) {
            return Result.fail(groupResult.error);
        }

        const editorWatchIds: string[] = [];
        for (const node of flattenNodes(tree)) {
            const type = this.nodeTypes.get(node.type);
            if (!type) {
                continue;
            }
            for (const watchId of type.watchIds(node)) {
                if (!editorWatchIds.includes(watchId)) {
                    editorWatchIds.push(watchId);
                }
            }
        }

        const settingsResult = await this.settingsRecords.create({
            menuId: menu.menuId,
            groupId: menu.menuId,
            editorWatchIds
        });
        if (settingsResult.isFail()) {
            return Result.fail(settingsResult.error);
        }

        await this.eventPublisher.publish(
            new NavigationMenuAfterCreateEvent({ menu, group: groupResult.value })
        );

        return Result.ok(menu);
    }
}

export const CreateMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateMenuUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuTreeValidator,
        NodeTypeRegistry,
        MenuGroupRepository,
        MenuSettingsRecordRepository,
        CreateMenuRepository,
        EventPublisher
    ]
});
