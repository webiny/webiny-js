import { Result } from "@webiny/feature/api";
import { CheckMenuSlugUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { MenuSlugSchema } from "~/api/features/CreateMenu/schema.js";
import {
    NavigationMenuNotAuthorizedError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";

class CheckMenuSlugUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly builds: MenuBuildRepository.Interface,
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

        const existing = await this.groups.findBySlug(slug);
        if (existing.isFail()) {
            return Result.fail(existing.error);
        }

        let ownerGroupId: string | null = null;
        let ownerRootMenuId: string | null = null;
        if (existing.value && existing.value.groupId !== groupId) {
            ownerGroupId = existing.value.groupId;
            ownerRootMenuId = existing.value.rootMenuId;
        } else {
            const builtResult = await this.builds.listBySlug(slug);
            if (builtResult.isFail()) {
                return Result.fail(builtResult.error);
            }
            const held = builtResult.value.find(build => build.groupId !== groupId);
            if (held) {
                ownerGroupId = held.groupId;
                const heldGroup = await this.groups.get(held.groupId);
                if (heldGroup.isFail()) {
                    return Result.fail(heldGroup.error);
                }
                // A group id is its root menu id at creation, so it stands in for a missing group.
                ownerRootMenuId = heldGroup.value?.rootMenuId ?? held.groupId;
            }
        }

        if (ownerGroupId === null || ownerRootMenuId === null) {
            return Result.ok({ available: true });
        }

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
    dependencies: [
        NavigationMenuPermissions,
        MenuGroupRepository,
        MenuBuildRepository,
        ListLatestMenusRepository
    ]
});
