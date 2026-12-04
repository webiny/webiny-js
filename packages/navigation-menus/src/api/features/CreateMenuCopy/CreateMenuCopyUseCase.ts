import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { CreateMenuCopyUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateMenuCopyInputSchema } from "./schema.js";
import { CreateMenuRepository } from "~/api/features/CreateMenu/abstractions.js";
import { NavigationMenuAfterCreateEvent } from "~/api/features/CreateMenu/events.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions.js";
import { GroupMembersRepository } from "~/api/features/GroupMembers/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuLanguageMapper } from "~/api/features/MenuLanguageMapper/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import {
    NavigationMenuLanguageTakenError,
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";
import { cloneMenuTree } from "~/api/domain/cloneMenuTree.js";
import { isPublishingMode } from "~/api/domain/isPublishingMode.js";
import { menuTreeHash } from "~/api/domain/menuTreeHash.js";
import { toSourceTree } from "~/api/domain/sourceTree.js";
import { flattenNodes } from "~/api/domain/tree.js";
import { collectWatchIds } from "~/api/domain/watchIds.js";
import { createMenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";

const DEFAULT_SYNC_MODE: NavigationMenuSyncMode = "publishWhenTranslated";

class CreateMenuCopyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly groupMembers: GroupMembersRepository.Interface,
        private readonly listLatestMenus: ListLatestMenusRepository.Interface,
        private readonly mapper: MenuLanguageMapper.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly nodeFields: NodeFieldRegistry.Interface,
        private readonly repository: CreateMenuRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<NavigationMenuWriteResult, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }
        if (!(await this.permissions.canCreate("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = CreateMenuCopyInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const { menuId, language } = parsed.data;
        const syncMode = parsed.data.syncMode ?? DEFAULT_SYNC_MODE;

        if (isPublishingMode(syncMode) && !(await this.permissions.canPublish("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const recordResult = await this.settingsRecords.get(menuId);
        if (recordResult.isFail()) {
            return Result.fail(recordResult.error);
        }
        if (!recordResult.value) {
            return Result.fail(new NavigationMenuNotFoundError(menuId));
        }
        const { groupId } = recordResult.value;

        const groupResult = await this.groups.get(groupId);
        if (groupResult.isFail()) {
            return Result.fail(groupResult.error);
        }
        if (!groupResult.value) {
            return Result.fail(new NavigationMenuNotFoundError(groupId));
        }
        const rootMenuId = groupResult.value.rootMenuId;

        let sourceResult = await this.getMenu.execute({
            menuId: rootMenuId,
            revision: "published"
        });
        if (sourceResult.isFail() && sourceResult.error instanceof NavigationMenuNotFoundError) {
            sourceResult = await this.getMenu.execute({ menuId: rootMenuId, revision: "latest" });
        }
        if (sourceResult.isFail()) {
            return Result.fail(sourceResult.error);
        }
        const source = sourceResult.value.menu;

        const membersResult = await this.groupMembers.execute(groupId);
        if (membersResult.isFail()) {
            return Result.fail(membersResult.error);
        }
        const latestResult = await this.listLatestMenus.execute(
            membersResult.value.map(member => member.menuId)
        );
        if (latestResult.isFail()) {
            return Result.fail(latestResult.error);
        }
        const holder = [source, ...latestResult.value].find(item => item.language === language);
        if (holder) {
            return Result.fail(new NavigationMenuLanguageTakenError(language, holder.menuId));
        }

        const sourceTree = toSourceTree(source.tree);
        const mappedResult = await this.mapper.execute(flattenNodes(sourceTree), language);
        if (mappedResult.isFail()) {
            return Result.fail(mappedResult.error);
        }

        const tree = cloneMenuTree({
            sourceTree,
            mapped: mappedResult.value,
            getType: type => this.nodeTypes.get(type),
            translatableFieldIds: this.nodeFields
                .list()
                .filter(field => field.translatable)
                .map(field => field.fieldId)
        });

        const menuResult = await this.repository.execute({ title: source.title, language, tree });
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }
        const menu = menuResult.value;

        const createdRecord = await this.settingsRecords.create({
            menuId: menu.menuId,
            groupId,
            source: rootMenuId,
            syncMode,
            editorWatchIds: collectWatchIds(tree, type => this.nodeTypes.get(type)),
            clonedSourceHash: menuTreeHash(sourceTree),
            adoptRequestedAt: isPublishingMode(syncMode) ? new Date().toISOString() : undefined
        });
        if (createdRecord.isFail()) {
            return Result.fail(createdRecord.error);
        }

        await this.eventPublisher.publish(
            new NavigationMenuAfterCreateEvent({ menu, group: groupResult.value })
        );

        const triggered = await this.triggerGroupBuild.execute({
            groupKeys: [groupId],
            touchedMenuIds: [menu.menuId]
        });
        if (triggered.isFail()) {
            this.logger.error(
                { error: triggered.error, menuId: menu.menuId },
                "Could not trigger a build after a menu copy was created."
            );
        }

        return Result.ok({ menu, token: createMenuEditToken(menu, null), warnings: [] });
    }
}

export const CreateMenuCopyUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateMenuCopyUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuGroupRepository,
        MenuSettingsRecordRepository,
        GetMenuRepository,
        GroupMembersRepository,
        ListLatestMenusRepository,
        MenuLanguageMapper,
        NodeTypeRegistry,
        NodeFieldRegistry,
        CreateMenuRepository,
        EventPublisher,
        TriggerGroupBuild,
        Logger
    ]
});
