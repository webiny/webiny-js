import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { ChangeMenuSlugUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ChangeMenuSlugInputSchema } from "./schema.js";
import { NavigationMenuGroupAfterSlugChangeEvent } from "./events.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuGroupSlugLock } from "~/api/features/MenuGroupSlugLock/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuSlugLockedError,
    NavigationMenuSlugTakenError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";

class ChangeMenuSlugUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly slugLock: MenuGroupSlugLock.Interface,
        private readonly builds: MenuBuildRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<NavigationMenuGroup, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canEdit("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = ChangeMenuSlugInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const { groupId, slug } = parsed.data;

        const groupResult = await this.groups.get(groupId);
        if (groupResult.isFail()) {
            return Result.fail(groupResult.error);
        }
        const group = groupResult.value;
        if (!group) {
            return Result.fail(new NavigationMenuNotFoundError(groupId));
        }

        if (group.slug === slug) {
            return Result.ok(group);
        }

        if (await this.slugLock.isLocked(groupId)) {
            return Result.fail(new NavigationMenuSlugLockedError(groupId));
        }

        const existingResult = await this.groups.findBySlug(slug);
        if (existingResult.isFail()) {
            return Result.fail(existingResult.error);
        }
        const existing = existingResult.value;
        if (existing && existing.groupId !== groupId) {
            return Result.fail(new NavigationMenuSlugTakenError(slug));
        }

        const builtResult = await this.builds.listBySlug(slug);
        if (builtResult.isFail()) {
            return Result.fail(builtResult.error);
        }
        if (builtResult.value.some(build => build.groupId !== groupId)) {
            return Result.fail(new NavigationMenuSlugTakenError(slug));
        }

        const updateResult = await this.groups.updateSlug(groupId, slug);
        if (updateResult.isFail()) {
            return Result.fail(updateResult.error);
        }

        await this.eventPublisher.publish(
            new NavigationMenuGroupAfterSlugChangeEvent({
                groupId,
                slug,
                previousSlug: group.slug
            })
        );

        return Result.ok(updateResult.value);
    }
}

export const ChangeMenuSlugUseCase = UseCaseAbstraction.createImplementation({
    implementation: ChangeMenuSlugUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuGroupRepository,
        MenuGroupSlugLock,
        MenuBuildRepository,
        EventPublisher
    ]
});
