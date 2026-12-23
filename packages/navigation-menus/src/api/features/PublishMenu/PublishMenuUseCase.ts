import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { PublishMenuRepository } from "./abstractions/index.js";
import { PublishMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { PublishMenuInputSchema } from "./schema.js";
import { NavigationMenuAfterPublishEvent } from "./events.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions/index.js";
import { StaleMenuGuard } from "~/api/features/StaleMenuGuard/abstractions.js";
import { GetWriteBaseRepository } from "~/api/features/GetWriteBase/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { NavigationMenuChangedError } from "~/api/domain/errors.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import { CopyPublish } from "~/api/domain/CopyPublish.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";

class PublishMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly guard: StaleMenuGuard.Interface,
        private readonly validator: MenuTreeValidator.Interface,
        private readonly getWriteBase: GetWriteBaseRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly repository: PublishMenuRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<NavigationMenuWriteResult, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canPublish("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = PublishMenuInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const { revisionId, token } = parsed.data;
        if (!token) {
            return Result.fail(new NavigationMenuValidationError("Token is required."));
        }
        const menuId = revisionId.split("#")[0];

        const currentResult = await this.getMenu.execute({ menuId, revision: revisionId });
        if (currentResult.isFail()) {
            return Result.fail(currentResult.error);
        }
        const {
            menu: storedRevision,
            token: current,
            publishedRevisionId,
            latestSavedBy
        } = currentResult.value;

        const revisionResult = StoredMenuReader.toMenu(storedRevision);
        if (revisionResult.isFail()) {
            return Result.fail(revisionResult.error);
        }
        const revision = revisionResult.value;

        const guardResult = this.guard.check(current, token, {
            savedBy: latestSavedBy.displayName,
            savedOn: current.savedOn
        });
        if (guardResult.isFail()) {
            return Result.fail(guardResult.error);
        }

        if (publishedRevisionId === revisionId) {
            return Result.ok({ menu: revision, token: current });
        }

        const issues = await this.validator.execute({ tree: revision.tree, mode: "publish" });
        if (issues.length > 0) {
            return Result.fail(new NavigationMenuValidationError(issues));
        }

        const baseResult = await this.getWriteBase.execute({
            revisionId: current.latestRevisionId,
            savedOn: current.savedOn
        });
        if (baseResult.isFail()) {
            const { error } = baseResult;
            if (error instanceof NavigationMenuChangedError) {
                return Result.fail(this.guard.fromChanged(error, token));
            }
            return Result.fail(error);
        }

        const isRollback = revisionId !== current.latestRevisionId;

        // A rollback of a copy in a publishing mode would be undone by the next build.
        let switchToDraft = false;
        if (isRollback) {
            const recordResult = await this.settingsRecords.get(menuId);
            if (recordResult.isFail()) {
                return Result.fail(recordResult.error);
            }
            const record = recordResult.value;
            switchToDraft = !!record?.source && CopyPublish.isPublishingMode(record.syncMode);
            if (switchToDraft) {
                const switched = await this.settingsRecords.update(menuId, { syncMode: "draft" });
                if (switched.isFail()) {
                    return Result.fail(switched.error);
                }
            }
        }

        const storedResult = await this.repository.execute({ revisionId });
        if (storedResult.isFail()) {
            return Result.fail(storedResult.error);
        }
        const menuResult = StoredMenuReader.toMenu(storedResult.value);
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }
        const menu = menuResult.value;

        await this.eventPublisher.publish(
            new NavigationMenuAfterPublishEvent({ menu, origin: "editor", isRollback })
        );

        const afterResult = await this.getMenu.execute({ menuId });
        if (afterResult.isFail()) {
            return Result.fail(afterResult.error);
        }

        const writeResult: NavigationMenuWriteResult = { menu, token: afterResult.value.token };
        if (switchToDraft) {
            writeResult.syncModeChanged = "draft";
        }

        return Result.ok(writeResult);
    }
}

export const PublishMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: PublishMenuUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        GetMenuRepository,
        StaleMenuGuard,
        MenuTreeValidator,
        GetWriteBaseRepository,
        MenuSettingsRecordRepository,
        PublishMenuRepository,
        EventPublisher
    ]
});
