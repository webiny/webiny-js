import { Result } from "@webiny/feature/api";
import { CheckMenuSlugUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuSlugOwnerRepository } from "~/api/features/MenuSlugOwner/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { MenuSlugSchema } from "~/api/features/CreateMenu/schema.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";

class CheckMenuSlugUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly slugOwner: MenuSlugOwnerRepository.Interface,
        private readonly listLatestMenus: ListLatestMenusRepository.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = MenuSlugSchema.safeParse(input.slug);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const slug = parsed.data;
        const { groupId } = input;

        const owner = await this.slugOwner.execute(slug, groupId);
        if (owner.isFail()) {
            return Result.fail(owner.error);
        }
        if (!owner.value) {
            return Result.ok({ available: true });
        }
        const { groupId: ownerGroupId, rootMenuId: ownerRootMenuId } = owner.value;

        const latest = await this.listLatestMenus.execute([ownerRootMenuId]);
        if (latest.isFail()) {
            return Result.fail(latest.error);
        }

        return Result.ok({
            available: false,
            takenBy: {
                groupId: ownerGroupId,
                rootMenuId: ownerRootMenuId,
                title: latest.value[0]?.title ?? ""
            }
        });
    }
}

export const CheckMenuSlugUseCase = UseCaseAbstraction.createImplementation({
    implementation: CheckMenuSlugUseCaseImpl,
    dependencies: [NavigationMenuPermissions, MenuSlugOwnerRepository, ListLatestMenusRepository]
});
