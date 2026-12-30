import { Result } from "@webiny/feature/api";
import { MenuSlugOwnerRepository as RepositoryAbstraction } from "./abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

class MenuSlugOwnerRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly groups: MenuGroupRepository.Interface,
        private readonly builds: MenuBuildRepository.Interface
    ) {}

    async execute(
        slug: string,
        exceptGroupId?: string
    ): Promise<Result<RepositoryAbstraction.Owner | null, NavigationMenuPersistenceError>> {
        const existing = await this.groups.findBySlug(slug);
        if (existing.isFail()) {
            return Result.fail(existing.error);
        }
        if (existing.value && existing.value.groupId !== exceptGroupId) {
            return Result.ok({
                groupId: existing.value.groupId,
                rootMenuId: existing.value.rootMenuId
            });
        }

        const builtResult = await this.builds.listBySlug(slug);
        if (builtResult.isFail()) {
            return Result.fail(builtResult.error);
        }
        const held = builtResult.value.find(build => build.groupId !== exceptGroupId);
        if (!held) {
            return Result.ok(null);
        }

        const heldGroup = await this.groups.get(held.groupId);
        if (heldGroup.isFail()) {
            return Result.fail(heldGroup.error);
        }
        // A group id is its root menu id at creation, so it stands in for a missing group.
        return Result.ok({
            groupId: held.groupId,
            rootMenuId: heldGroup.value?.rootMenuId ?? held.groupId
        });
    }
}

export const MenuSlugOwnerRepository = RepositoryAbstraction.createImplementation({
    implementation: MenuSlugOwnerRepositoryImpl,
    dependencies: [MenuGroupRepository, MenuBuildRepository]
});
