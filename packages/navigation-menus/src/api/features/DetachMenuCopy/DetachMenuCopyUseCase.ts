import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { DetachMenuCopyUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DetachMenuCopyInputSchema } from "./schema.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSlugOwnerRepository } from "~/api/features/MenuSlugOwner/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions/index.js";
import { UpdateMenuRepository } from "~/api/features/UpdateMenu/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { NavigationMenuDuplicatingError } from "~/api/domain/errors.js";
import { NavigationMenuNotACopyError } from "~/api/domain/errors.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuSlugTakenError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import { EditorSyncFieldsMerger } from "~/api/domain/EditorSyncFieldsMerger.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import { MenuValue } from "~/api/domain/MenuValue.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";

class DetachMenuCopyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly slugOwner: MenuSlugOwnerRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly updateMenu: UpdateMenuRepository.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<NavigationMenuGroup, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canEdit("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = DetachMenuCopyInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const { menuId, slug } = parsed.data;

        const recordResult = await this.settingsRecords.get(menuId);
        if (recordResult.isFail()) {
            return Result.fail(recordResult.error);
        }
        const record = recordResult.value;
        if (!record) {
            return Result.fail(new NavigationMenuNotFoundError(menuId));
        }
        if (!record.source) {
            return Result.fail(new NavigationMenuNotACopyError(menuId));
        }
        const previousGroupId = record.groupId;

        const previousGroupResult = await this.groups.get(previousGroupId);
        if (previousGroupResult.isFail()) {
            return Result.fail(previousGroupResult.error);
        }
        // A missing group cannot be duplicating: detach proceeds and rescues an orphan copy.
        if (previousGroupResult.value?.duplicating) {
            return Result.fail(new NavigationMenuDuplicatingError(previousGroupId));
        }

        const owner = await this.slugOwner.execute(slug, menuId);
        if (owner.isFail()) {
            return Result.fail(owner.error);
        }
        if (owner.value) {
            return Result.fail(new NavigationMenuSlugTakenError(slug));
        }

        const groupResult = await this.groups.get(menuId);
        if (groupResult.isFail()) {
            return Result.fail(groupResult.error);
        }
        let group = groupResult.value;
        if (!group) {
            const created = await this.groups.create({
                groupId: menuId,
                rootMenuId: menuId,
                slug
            });
            if (created.isFail()) {
                return Result.fail(created.error);
            }
            group = created.value;
        } else if (group.slug !== slug) {
            // A half-done detach left this group; the settings record is the retry anchor.
            const renamed = await this.groups.updateSlug(menuId, slug);
            if (renamed.isFail()) {
                return Result.fail(renamed.error);
            }
            group = renamed.value;
        }

        const updated = await this.settingsRecords.update(menuId, {
            groupId: menuId,
            source: null,
            syncMode: null,
            clonedSourceHash: null,
            adoptRequestedAt: null
        });
        if (updated.isFail()) {
            return Result.fail(updated.error);
        }

        /*
         * Best effort, after the record update: a copy that still carried its links would be
         * duplicated by the next sync. A failure leaves stale flags that the next editor save
         * strips, since the menu is no longer a copy.
         */
        const latest = await this.getMenu.execute({ menuId });
        const menuResult = latest.flatMap(({ menu }) => StoredMenuReader.toMenu(menu));
        if (menuResult.isFail()) {
            this.logger.error(
                { error: menuResult.error, menuId },
                "Could not read a detached menu copy to clear its copy flags."
            );
        } else {
            const menu = menuResult.value;
            const tree = EditorSyncFieldsMerger.merge({
                tree: menu.tree,
                previousTree: menu.tree,
                isCopy: false,
                translatableFieldIds: []
            });
            if (!MenuValue.equals(tree, menu.tree)) {
                const nodes = FlatNodes.flatten(tree);
                const written = await this.updateMenu.execute({
                    menuId,
                    nodes,
                    base: { revisionId: menu.id, savedOn: menu.savedOn }
                });
                if (written.isFail()) {
                    this.logger.error(
                        { error: written.error, menuId },
                        "Could not clear the copy flags of a detached menu copy."
                    );
                }
            }
        }

        const groupKeys = [previousGroupId, menuId];
        const triggered = await this.triggerGroupBuild.execute({
            groupKeys,
            touchedMenuIds: [menuId]
        });
        if (triggered.isFail()) {
            this.logger.error(
                { error: triggered.error, menuId, groupKeys },
                "Could not trigger a build after a menu copy was detached."
            );
        }

        return Result.ok(group);
    }
}

export const DetachMenuCopyUseCase = UseCaseAbstraction.createImplementation({
    implementation: DetachMenuCopyUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuGroupRepository,
        MenuSlugOwnerRepository,
        MenuSettingsRecordRepository,
        GetMenuRepository,
        UpdateMenuRepository,
        TriggerGroupBuild,
        Logger
    ]
});
