import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { PublishMenuRepository, PublishMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PublishMenuInputSchema } from "./schema.js";
import { NavigationMenuAfterPublishEvent } from "./events.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions.js";
import { StaleMenuGuard } from "~/api/features/StaleMenuGuard/abstractions.js";
import {
    NavigationMenuNotAuthorizedError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";

class PublishMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly guard: StaleMenuGuard.Interface,
        private readonly validator: MenuTreeValidator.Interface,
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
        const origin = parsed.data.origin ?? "editor";
        if (origin === "editor" && !token) {
            return Result.fail(new NavigationMenuValidationError("Token is required."));
        }
        const menuId = revisionId.split("#")[0];

        const currentResult = await this.getMenu.execute({ menuId, revision: revisionId });
        if (currentResult.isFail()) {
            return Result.fail(currentResult.error);
        }
        const {
            menu: revision,
            token: current,
            publishedRevisionId,
            latestSavedBy
        } = currentResult.value;

        if (origin === "editor") {
            const guardResult = this.guard.check(current, token!, {
                savedBy: latestSavedBy.displayName,
                savedOn: current.savedOn
            });
            if (guardResult.isFail()) {
                return Result.fail(guardResult.error);
            }
        }

        if (publishedRevisionId === revisionId) {
            return Result.ok({ menu: revision, token: current });
        }

        if (origin === "editor") {
            const issues = await this.validator.execute({ tree: revision.tree, mode: "publish" });
            if (issues.length > 0) {
                return Result.fail(new NavigationMenuValidationError(issues));
            }
        }

        const isRollback = revisionId !== current.latestRevisionId;

        const menuResult = await this.repository.execute({ revisionId });
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }
        const menu = menuResult.value;

        await this.eventPublisher.publish(
            new NavigationMenuAfterPublishEvent({ menu, origin, isRollback })
        );

        const afterResult = await this.getMenu.execute({ menuId });
        if (afterResult.isFail()) {
            return Result.fail(afterResult.error);
        }

        return Result.ok({ menu, token: afterResult.value.token });
    }
}

export const PublishMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: PublishMenuUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        GetMenuRepository,
        StaleMenuGuard,
        MenuTreeValidator,
        PublishMenuRepository,
        EventPublisher
    ]
});
