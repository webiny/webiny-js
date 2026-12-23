import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { UnpublishMenuRepository } from "./abstractions/index.js";
import { UnpublishMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { UnpublishMenuInputSchema } from "./schema.js";
import { NavigationMenuAfterUnpublishEvent } from "./events.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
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

class UnpublishMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly guard: StaleMenuGuard.Interface,
        private readonly getWriteBase: GetWriteBaseRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly repository: UnpublishMenuRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<NavigationMenuWriteResult, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canUnpublish("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = UnpublishMenuInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const { menuId, token } = parsed.data;

        const currentResult = await this.getMenu.execute({ menuId });
        if (currentResult.isFail()) {
            return Result.fail(currentResult.error);
        }
        const {
            menu: latest,
            token: current,
            publishedRevisionId,
            latestSavedBy
        } = currentResult.value;

        // A menu whose latest revision has broken nodes fails here, before anything is written.
        const latestResult = StoredMenuReader.toMenu(latest);
        if (latestResult.isFail()) {
            return Result.fail(latestResult.error);
        }

        const guardResult = this.guard.check(current, token, {
            savedBy: latestSavedBy.displayName,
            savedOn: current.savedOn
        });
        if (guardResult.isFail()) {
            return Result.fail(guardResult.error);
        }

        if (!publishedRevisionId) {
            return Result.fail(new NavigationMenuValidationError("Menu is not published."));
        }

        // A copy in a publishing mode would be published again by the next build.
        const recordResult = await this.settingsRecords.get(menuId);
        if (recordResult.isFail()) {
            return Result.fail(recordResult.error);
        }
        const record = recordResult.value;
        const switchToDraft = !!record?.source && CopyPublish.isPublishingMode(record.syncMode);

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

        if (switchToDraft) {
            const switched = await this.settingsRecords.update(menuId, { syncMode: "draft" });
            if (switched.isFail()) {
                return Result.fail(switched.error);
            }
        }

        const storedResult = await this.repository.execute({ revisionId: publishedRevisionId });
        if (storedResult.isFail()) {
            return Result.fail(storedResult.error);
        }
        const menuResult = StoredMenuReader.toMenu(storedResult.value);
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }
        const menu = menuResult.value;

        await this.eventPublisher.publish(new NavigationMenuAfterUnpublishEvent({ menu }));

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

export const UnpublishMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: UnpublishMenuUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        GetMenuRepository,
        StaleMenuGuard,
        GetWriteBaseRepository,
        MenuSettingsRecordRepository,
        UnpublishMenuRepository,
        EventPublisher
    ]
});
