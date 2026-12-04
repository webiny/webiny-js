import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import {
    UnpublishMenuRepository,
    UnpublishMenuUseCase as UseCaseAbstraction
} from "./abstractions.js";
import { UnpublishMenuInputSchema } from "./schema.js";
import { NavigationMenuAfterUnpublishEvent } from "./events.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions.js";
import { StaleMenuGuard } from "~/api/features/StaleMenuGuard/abstractions.js";
import {
    NavigationMenuNotAuthorizedError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";

class UnpublishMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly guard: StaleMenuGuard.Interface,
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
        const { token: current, publishedRevisionId, latestSavedBy } = currentResult.value;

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

        const menuResult = await this.repository.execute({ revisionId: publishedRevisionId });
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }
        const menu = menuResult.value;

        await this.eventPublisher.publish(new NavigationMenuAfterUnpublishEvent({ menu }));

        const afterResult = await this.getMenu.execute({ menuId });
        if (afterResult.isFail()) {
            return Result.fail(afterResult.error);
        }

        return Result.ok({ menu, token: afterResult.value.token });
    }
}

export const UnpublishMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: UnpublishMenuUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        GetMenuRepository,
        StaleMenuGuard,
        UnpublishMenuRepository,
        EventPublisher
    ]
});
