import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { CreateMenuCopyUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateMenuCopyInputSchema } from "./schema.js";
import { CreateMenuRepository } from "~/api/features/CreateMenu/abstractions/index.js";
import { NavigationMenuAfterCreateEvent } from "~/api/features/CreateMenu/events.js";
import { PrepareMenuCopy } from "~/api/features/PrepareMenuCopy/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { NavigationMenuDuplicatingError } from "~/api/domain/errors.js";
import { NavigationMenuLanguageTakenError } from "~/api/domain/errors.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import { CopyPublish } from "~/api/domain/CopyPublish.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import { MenuTreeHash } from "~/api/domain/MenuTreeHash.js";
import { MenuEditTokenFactory } from "~/api/domain/MenuEditTokenFactory.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";
import { DEFAULT_SYNC_MODE } from "~/api/domain/defaultSyncMode.js";

class CreateMenuCopyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly prepareMenuCopy: PrepareMenuCopy.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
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

        if (
            CopyPublish.isPublishingMode(syncMode) &&
            !(await this.permissions.canPublish("menu"))
        ) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const preparedResult = await this.prepareMenuCopy.execute({ menuId, language });
        if (preparedResult.isFail()) {
            return Result.fail(preparedResult.error);
        }
        const { group, source, sourceTree, takenBy, tree } = preparedResult.value;
        if (group.duplicating) {
            return Result.fail(new NavigationMenuDuplicatingError(group.groupId));
        }
        if (takenBy) {
            return Result.fail(new NavigationMenuLanguageTakenError(language, takenBy));
        }
        const groupId = group.groupId;
        const rootMenuId = group.rootMenuId;

        const nodes = FlatNodes.flatten(tree);
        const storedResult = await this.repository.execute({
            title: source.title,
            language,
            nodes
        });
        if (storedResult.isFail()) {
            return Result.fail(storedResult.error);
        }
        const menuResult = StoredMenuReader.toMenu(storedResult.value);
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }
        const menu = menuResult.value;

        let adoptRequestedAt: string | undefined;
        if (CopyPublish.isPublishingMode(syncMode)) {
            adoptRequestedAt = new Date().toISOString();
        }
        const createdRecord = await this.settingsRecords.create({
            menuId: menu.menuId,
            groupId,
            source: rootMenuId,
            syncMode,
            clonedSourceHash: MenuTreeHash.from(sourceTree).toString(),
            adoptRequestedAt
        });
        if (createdRecord.isFail()) {
            return Result.fail(createdRecord.error);
        }

        await this.eventPublisher.publish(new NavigationMenuAfterCreateEvent({ menu, group }));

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

        return Result.ok({ menu, token: MenuEditTokenFactory.create(menu, null), warnings: [] });
    }
}

export const CreateMenuCopyUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateMenuCopyUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        PrepareMenuCopy,
        MenuSettingsRecordRepository,
        CreateMenuRepository,
        EventPublisher,
        TriggerGroupBuild,
        Logger
    ]
});
