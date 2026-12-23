import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { UpdateMenuRepository } from "./abstractions/index.js";
import { UpdateMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { UpdateMenuInputSchema } from "./schema.js";
import { NavigationMenuAfterUpdateEvent } from "./events.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";
import { MenuSettingsValidator } from "~/api/features/MenuSettingsValidator/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions/index.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { StaleMenuGuard } from "~/api/features/StaleMenuGuard/abstractions.js";
import { NavigationMenuChangedError } from "~/api/domain/errors.js";
import { NavigationMenuStaleError } from "~/api/domain/errors.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import { EditorSyncFieldsMerger } from "~/api/domain/EditorSyncFieldsMerger.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import { TranslationFlags } from "~/api/domain/TranslationFlags.js";
import { MenuEditTokenFactory } from "~/api/domain/MenuEditTokenFactory.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";
import type { StoredNavigationMenuNode } from "~/api/domain/StoredNavigationMenu.js";

class UpdateMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly guard: StaleMenuGuard.Interface,
        private readonly validator: MenuTreeValidator.Interface,
        private readonly settingsValidator: MenuSettingsValidator.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly repository: UpdateMenuRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface,
        private readonly nodeFields: NodeFieldRegistry.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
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
        const { menuId, token } = parsed.data;
        const title = parsed.data.title ?? undefined;
        let rawTree: NavigationMenuNode[] | undefined;
        if (parsed.data.tree) {
            rawTree = parsed.data.tree as NavigationMenuNode[];
        }
        if (title === undefined && rawTree === undefined && parsed.data.settings === undefined) {
            return Result.fail(new NavigationMenuValidationError("Nothing to update."));
        }

        const currentResult = await this.getMenu.execute({ menuId });
        if (currentResult.isFail()) {
            return Result.fail(currentResult.error);
        }
        const {
            menu: storedOriginal,
            token: current,
            publishedRevisionId,
            latestSavedBy
        } = currentResult.value;

        const originalResult = StoredMenuReader.toMenu(storedOriginal);
        if (originalResult.isFail()) {
            return Result.fail(originalResult.error);
        }
        const original = originalResult.value;

        const guardResult = this.guard.check(current, token, {
            savedBy: latestSavedBy.displayName,
            savedOn: current.savedOn
        });
        if (guardResult.isFail()) {
            return Result.fail(guardResult.error);
        }

        const recordResult = await this.settingsRecords.get(menuId);
        if (recordResult.isFail()) {
            return Result.fail(recordResult.error);
        }
        const record = recordResult.value;
        if (!record) {
            return Result.fail(new NavigationMenuNotFoundError(menuId));
        }

        if (rawTree) {
            const structureIssues = await this.validator.execute({
                tree: rawTree,
                mode: "structure"
            });
            if (structureIssues.length > 0) {
                return Result.fail(new NavigationMenuValidationError(structureIssues));
            }
        }

        let inputTree: NavigationMenuNode[] | undefined;
        if (rawTree) {
            const translatableFieldIds = this.nodeFields.translatableIds();
            inputTree = EditorSyncFieldsMerger.merge({
                tree: rawTree,
                previousTree: original.tree,
                isCopy: !!record.source,
                translatableFieldIds
            });
        }

        if (inputTree) {
            const issues = await this.validator.execute({
                tree: inputTree,
                previousTree: original.tree,
                mode: "editor"
            });
            if (issues.length > 0) {
                return Result.fail(new NavigationMenuValidationError(issues));
            }
        }

        const checked = await this.settingsValidator.execute({
            settings: parsed.data.settings,
            previousSettings: original.settings,
            tree: inputTree,
            previousTree: original.tree
        });
        if (checked.issues.length > 0) {
            return Result.fail(new NavigationMenuValidationError(checked.issues));
        }
        const { settings, tree } = checked;

        let nodes: StoredNavigationMenuNode[] | undefined;
        if (tree) {
            nodes = FlatNodes.flatten(tree);
        }
        const storedResult = await this.repository.execute({
            menuId,
            title,
            nodes,
            settings,
            base: { revisionId: current.latestRevisionId, savedOn: current.savedOn }
        });
        if (storedResult.isFail()) {
            const { error } = storedResult;
            if (!(error instanceof NavigationMenuChangedError)) {
                return Result.fail(error);
            }
            const { latest } = error.data;
            if (!latest) {
                return Result.fail(new NavigationMenuStaleError("editor"));
            }
            const { savedBy, ...changed } = latest;
            const changedResult = this.guard.check({ ...current, ...changed }, token, {
                savedBy,
                savedOn: latest.savedOn
            });
            return Result.fail(changedResult.isFail() ? changedResult.error : error);
        }
        const menuResult = StoredMenuReader.toMenu(storedResult.value);
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }
        const menu = menuResult.value;

        await this.eventPublisher.publish(new NavigationMenuAfterUpdateEvent({ menu, original }));

        const flagsBefore = TranslationFlags.count(original.tree);
        const flagsAfter = TranslationFlags.count(tree ?? original.tree);
        if (
            tree &&
            record.source &&
            record.syncMode === "publishWhenTranslated" &&
            flagsBefore.needsTranslation + flagsBefore.missingTranslation > 0 &&
            flagsAfter.needsTranslation + flagsAfter.missingTranslation === 0
        ) {
            const triggered = await this.triggerGroupBuild.execute({
                groupKeys: [record.groupId],
                touchedMenuIds: [menuId]
            });
            if (triggered.isFail()) {
                this.logger.error(
                    { error: triggered.error, menuId },
                    "Could not trigger a build after the last translation flag of a copy was cleared."
                );
            }
        }

        return Result.ok({
            menu,
            token: MenuEditTokenFactory.create(menu, publishedRevisionId),
            warnings: checked.warnings
        });
    }
}

export const UpdateMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateMenuUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        GetMenuRepository,
        StaleMenuGuard,
        MenuTreeValidator,
        MenuSettingsValidator,
        MenuSettingsRecordRepository,
        UpdateMenuRepository,
        EventPublisher,
        NodeFieldRegistry,
        TriggerGroupBuild,
        Logger
    ]
});
