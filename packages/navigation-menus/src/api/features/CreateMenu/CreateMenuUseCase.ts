import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { CreateMenuRepository } from "./abstractions/index.js";
import { CreateMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { CreateMenuInputSchema } from "./schema.js";
import { NavigationMenuAfterCreateEvent } from "./events.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";
import { MenuSettingsValidator } from "~/api/features/MenuSettingsValidator/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions/index.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSlugOwnerRepository } from "~/api/features/MenuSlugOwner/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuSlugTakenError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import { EditorSyncFieldsMerger } from "~/api/domain/EditorSyncFieldsMerger.js";
import { MenuWatchIds } from "~/api/domain/MenuWatchIds.js";
import { MenuEditTokenFactory } from "~/api/domain/MenuEditTokenFactory.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";

class CreateMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly validator: MenuTreeValidator.Interface,
        private readonly settingsValidator: MenuSettingsValidator.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly slugOwner: MenuSlugOwnerRepository.Interface,
        private readonly repository: CreateMenuRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface,
        private readonly nodeFields: NodeFieldRegistry.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<NavigationMenuWriteResult, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canCreate("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = CreateMenuInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }

        const { title, slug } = parsed.data;
        const language = parsed.data.language || undefined;
        const rawTree: NavigationMenuNode[] = parsed.data.tree ?? [];
        const structureIssues = await this.validator.execute({ tree: rawTree, mode: "structure" });
        if (structureIssues.length > 0) {
            return Result.fail(new NavigationMenuValidationError(structureIssues));
        }

        const inputTree = EditorSyncFieldsMerger.merge({
            tree: rawTree,
            previousTree: [],
            isCopy: false,
            translatableFieldIds: this.nodeFields
                .list()
                .filter(field => field.translatable)
                .map(field => field.fieldId)
        });

        const issues = await this.validator.execute({ tree: inputTree, mode: "editor" });
        if (issues.length > 0) {
            return Result.fail(new NavigationMenuValidationError(issues));
        }

        const checked = await this.settingsValidator.execute({
            previousSettings: {},
            tree: inputTree,
            previousTree: []
        });
        if (checked.issues.length > 0) {
            return Result.fail(new NavigationMenuValidationError(checked.issues));
        }
        const tree = checked.tree ?? inputTree;

        const owner = await this.slugOwner.execute(slug);
        if (owner.isFail()) {
            return Result.fail(owner.error);
        }
        if (owner.value) {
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

        const editorWatchIds = MenuWatchIds.collect(tree, type => this.nodeTypes.get(type));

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

        return Result.ok({
            menu,
            token: MenuEditTokenFactory.create(menu, null),
            warnings: checked.warnings
        });
    }
}

export const CreateMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateMenuUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuTreeValidator,
        MenuSettingsValidator,
        NodeTypeRegistry,
        MenuGroupRepository,
        MenuSettingsRecordRepository,
        MenuSlugOwnerRepository,
        CreateMenuRepository,
        EventPublisher,
        NodeFieldRegistry
    ]
});
