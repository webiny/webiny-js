import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { RestoreMenuNodesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { RestoreMenuNodesInputSchema } from "./schema.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions/index.js";
import { StaleMenuGuard } from "~/api/features/StaleMenuGuard/abstractions.js";
import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { UpdateMenuRepository } from "~/api/features/UpdateMenu/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { NavigationMenuNotACopyError } from "~/api/domain/errors.js";
import { NavigationMenuChangedError } from "~/api/domain/errors.js";
import { NavigationMenuStaleError } from "~/api/domain/errors.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationIssue } from "~/api/domain/errors.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import { MenuEditTokenFactory } from "~/api/domain/MenuEditTokenFactory.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";

class RestoreMenuNodesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly guard: StaleMenuGuard.Interface,
        private readonly validator: MenuTreeValidator.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly repository: UpdateMenuRepository.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<NavigationMenuWriteResult, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canEdit("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = RestoreMenuNodesInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const { menuId, nodeIds, token } = parsed.data;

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

        const tombstoneNodes = original.tree.filter(node => node.excludedFromSync);
        const tombstoneIdsList = tombstoneNodes.map(node => node.id);
        const tombstoneIds = new Set(tombstoneIdsList);
        const issues: NavigationMenuValidationIssue[] = [];
        for (const nodeId of new Set(nodeIds)) {
            if (!tombstoneIds.has(nodeId)) {
                issues.push({
                    path: `nodes.${nodeId}`,
                    nodeId,
                    code: "not_a_tombstone",
                    message: "The node is not a removed source node of this menu."
                });
            }
        }
        if (issues.length > 0) {
            return Result.fail(new NavigationMenuValidationError(issues));
        }

        const pendingNodes = original.tree.filter(node => node.restorePending);
        const pendingIdsList = pendingNodes.map(node => node.id);
        const pendingIds = new Set(pendingIdsList);
        const restorableIds = nodeIds.filter(nodeId => !pendingIds.has(nodeId));
        const restoring = new Set(restorableIds);
        if (restoring.size === 0) {
            return Result.ok({
                menu: original,
                token: MenuEditTokenFactory.create(original, publishedRevisionId),
                warnings: []
            });
        }
        const tree = original.tree.map(node => {
            if (!restoring.has(node.id)) {
                return node;
            }
            const flagged: NavigationMenuNode = { ...node, restorePending: true };
            return flagged;
        });

        const structureIssues = await this.validator.execute({ tree, mode: "structure" });
        if (structureIssues.length > 0) {
            return Result.fail(new NavigationMenuValidationError(structureIssues));
        }

        const nodes = FlatNodes.flatten(tree);
        const storedResult = await this.repository.execute({
            menuId,
            nodes,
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

        const triggered = await this.triggerGroupBuild.execute({
            groupKeys: [record.groupId],
            touchedMenuIds: [menuId],
            syncRequestedMenuIds: [menuId]
        });
        if (triggered.isFail()) {
            this.logger.error(
                { error: triggered.error, menuId },
                "Could not trigger a sync after nodes of a copy were restored."
            );
        }

        return Result.ok({
            menu,
            token: MenuEditTokenFactory.create(menu, publishedRevisionId),
            warnings: []
        });
    }
}

export const RestoreMenuNodesUseCase = UseCaseAbstraction.createImplementation({
    implementation: RestoreMenuNodesUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        GetMenuRepository,
        StaleMenuGuard,
        MenuTreeValidator,
        MenuSettingsRecordRepository,
        UpdateMenuRepository,
        TriggerGroupBuild,
        Logger
    ]
});
