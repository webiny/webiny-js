import { mdbid } from "@webiny/utils";
import { Result } from "@webiny/feature/api";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { DuplicateMenuGroupUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DuplicateMenuGroupInputSchema } from "./schema.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSlugOwnerRepository } from "~/api/features/MenuSlugOwner/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { CreateMenuRepository } from "~/api/features/CreateMenu/abstractions/index.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import type { DuplicateGroupTaskInput } from "~/api/features/DuplicateGroupTask/types.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NavigationMenuSlugTakenError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import { MenuWatchIds } from "~/api/domain/MenuWatchIds.js";
import { NAVIGATION_MENUS_DUPLICATE_GROUP_TASK } from "~/api/domain/constants.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";

class DuplicateMenuGroupUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly slugOwner: MenuSlugOwnerRepository.Interface,
        private readonly listLatestMenus: ListLatestMenusRepository.Interface,
        private readonly repository: CreateMenuRepository.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly taskService: TaskService.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<NavigationMenuGroup, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }
        if (!(await this.permissions.canCreate("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = DuplicateMenuGroupInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const { menuId, slug, title } = parsed.data;

        const recordResult = await this.settingsRecords.get(menuId);
        if (recordResult.isFail()) {
            return Result.fail(recordResult.error);
        }
        if (!recordResult.value) {
            return Result.fail(new NavigationMenuNotFoundError(menuId));
        }

        const oldGroupResult = await this.groups.get(recordResult.value.groupId);
        if (oldGroupResult.isFail()) {
            return Result.fail(oldGroupResult.error);
        }
        const oldGroup = oldGroupResult.value;
        if (!oldGroup) {
            return Result.fail(new NavigationMenuNotFoundError(recordResult.value.groupId));
        }

        const owner = await this.slugOwner.execute(slug);
        if (owner.isFail()) {
            return Result.fail(owner.error);
        }
        if (owner.value) {
            return Result.fail(new NavigationMenuSlugTakenError(slug));
        }

        const rootsResult = await this.listLatestMenus.execute([oldGroup.rootMenuId]);
        if (rootsResult.isFail()) {
            return Result.fail(rootsResult.error);
        }
        const oldRoot = rootsResult.value[0];
        if (!oldRoot) {
            return Result.fail(new NavigationMenuNotFoundError(oldGroup.rootMenuId));
        }

        const groupId = mdbid();

        /*
         * Write order: the root, its record, then the group. The group holds the slug and makes
         * the root a visible `duplicating` root with Retry, so it is written last: a failure
         * before it leaves a half-written root that holds no slug (listed without a group and
         * deletable like a half-created menu); a failure after it is healed by Retry.
         */
        const menuResult = await this.repository.execute({
            id: groupId,
            title,
            language: oldRoot.language,
            tree: oldRoot.tree,
            settings: oldRoot.settings
        });
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }

        const settingsResult = await this.settingsRecords.create({
            menuId: groupId,
            groupId,
            editorWatchIds: MenuWatchIds.collect(oldRoot.tree, type => this.nodeTypes.get(type))
        });
        if (settingsResult.isFail()) {
            return Result.fail(settingsResult.error);
        }

        const groupResult = await this.groups.create({
            groupId,
            rootMenuId: groupId,
            slug,
            duplicating: true,
            duplicateOf: oldGroup.groupId
        });
        if (groupResult.isFail()) {
            return Result.fail(groupResult.error);
        }

        // A trigger failure is returned: the visible `duplicating` root stays for Retry.
        const triggered = await this.taskService.trigger<DuplicateGroupTaskInput>({
            definition: NAVIGATION_MENUS_DUPLICATE_GROUP_TASK,
            input: { groupId }
        });
        if (triggered.isFail()) {
            return Result.fail(NavigationMenuPersistenceError.from(triggered.error));
        }

        const updated = await this.groups.update(groupId, { duplicateTaskId: triggered.value.id });
        if (updated.isFail()) {
            return Result.fail(updated.error);
        }

        return Result.ok(updated.value);
    }
}

export const DuplicateMenuGroupUseCase = UseCaseAbstraction.createImplementation({
    implementation: DuplicateMenuGroupUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuSettingsRecordRepository,
        MenuGroupRepository,
        MenuSlugOwnerRepository,
        ListLatestMenusRepository,
        CreateMenuRepository,
        NodeTypeRegistry,
        TaskService
    ]
});
