import { Result } from "@webiny/feature/api";
import { GetMenuBuildStatusBySystemUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { MenuBuildLanguageStatus, MenuBuildStopReason } from "~/api/domain/MenuBuildStatus.js";
import { GroupMembersRepository } from "~/api/features/GroupMembers/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { ListPublishedMenusRepository } from "~/api/features/ListPublishedMenus/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import { BuildFingerprint } from "~/api/features/BuildFingerprint/abstractions.js";
import { BuildRecordId } from "~/api/domain/BuildRecordId.js";
import { GroupOwnerLiveness } from "~/api/domain/GroupOwnerLiveness.js";
import type { FingerprintChange } from "~/api/domain/FingerprintChange.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationTargetTitles } from "~/api/domain/resolvedMenu.js";
import { MenuStoredJson } from "~/api/domain/MenuStoredJson.js";

class GetMenuBuildStatusBySystemUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly groupMembers: GroupMembersRepository.Interface,
        private readonly listLatestMenus: ListLatestMenusRepository.Interface,
        private readonly listPublishedMenus: ListPublishedMenusRepository.Interface,
        private readonly builds: MenuBuildRepository.Interface,
        private readonly owners: GroupOwnerRepository.Interface,
        private readonly requests: GroupRequestRepository.Interface,
        private readonly buildTaskStatus: BuildTaskStatus.Interface,
        private readonly fingerprint: BuildFingerprint.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        const { menu, group } = input;

        const membersResult = await this.groupMembers.execute(group.groupId);
        if (membersResult.isFail()) {
            return Result.fail(membersResult.error);
        }
        const menuIds = membersResult.value.map(record => record.menuId);

        const [latestResult, publishedResult, ownerResult, requestResult] = await Promise.all([
            this.listLatestMenus.execute(menuIds),
            this.listPublishedMenus.execute([menu.menuId]),
            this.owners.get(group.groupId),
            this.requests.get(group.groupId)
        ]);
        if (latestResult.isFail()) {
            return Result.fail(latestResult.error);
        }
        if (publishedResult.isFail()) {
            return Result.fail(publishedResult.error);
        }
        if (ownerResult.isFail()) {
            return Result.fail(ownerResult.error);
        }
        if (requestResult.isFail()) {
            return Result.fail(requestResult.error);
        }
        const owner = ownerResult.value;
        const request = requestResult.value;

        const buildKeys = latestResult.value.map(item => ({
            slug: group.slug,
            language: item.language
        }));
        const buildsResult = await this.builds.getMany(buildKeys);
        if (buildsResult.isFail()) {
            return Result.fail(buildsResult.error);
        }
        const buildEntries = buildsResult.value.map((build): [string, NavigationMenuBuild] => [
            BuildRecordId.from(build).toString(),
            build
        ]);
        const buildsByRecordId = new Map(buildEntries);

        const building = await GroupOwnerLiveness.isAlive(owner, this.buildTaskStatus, new Date());
        const outdated = !building && !!request && request.requestId !== owner?.handledRequestId;
        let stopReason: MenuBuildStopReason | null = null;
        if (outdated) {
            const stopped = owner?.stoppedRequestId === request?.requestId;
            stopReason = stopped ? "stopped" : "interrupted";
        }

        const languages: MenuBuildLanguageStatus[] = latestResult.value.map(item => {
            const buildKey = { slug: group.slug, language: item.language };
            const buildRecordId = BuildRecordId.from(buildKey).toString();
            const build = buildsByRecordId.get(buildRecordId);
            const error = owner?.buildErrors[item.menuId];
            const status: MenuBuildLanguageStatus = { menuId: item.menuId };
            if (item.language) {
                status.language = item.language;
            }
            if (build && build.menuId === item.menuId) {
                status.builtAt = build.builtAt;
            }
            if (error) {
                status.error = error;
            }
            return status;
        });

        const requestedBuildKey = { slug: group.slug, language: menu.language };
        const requestedBuildRecordId = BuildRecordId.from(requestedBuildKey).toString();
        const requestedBuild = buildsByRecordId.get(requestedBuildRecordId);
        let ownBuild: NavigationMenuBuild | null = null;
        if (requestedBuild && requestedBuild.menuId === menu.menuId) {
            ownBuild = requestedBuild;
        }
        const published = publishedResult.value[0];

        let codeChanges: FingerprintChange[] = [];
        if (ownBuild && published) {
            const publishedMenuResult = StoredMenuReader.toMenu(published);
            if (publishedMenuResult.isFail()) {
                return Result.fail(publishedMenuResult.error);
            }
            // A node type's fingerprint reads storage and throws on failure.
            try {
                const publishedMenu = publishedMenuResult.value;
                const current = await this.fingerprint.compute(publishedMenu);
                codeChanges = this.fingerprint.diffStored(
                    ownBuild.fingerprint,
                    current,
                    publishedMenu
                );
            } catch (error) {
                return Result.fail(NavigationMenuPersistenceError.from(error));
            }
        }

        let targetTitles: NavigationTargetTitles = {};
        if (ownBuild) {
            try {
                targetTitles = MenuStoredJson.parse<NavigationTargetTitles>(
                    ownBuild.targetTitles,
                    "targetTitles",
                    {}
                );
            } catch (error) {
                return Result.fail(NavigationMenuPersistenceError.from(error));
            }
        }

        return Result.ok({
            building,
            outdated,
            stopReason,
            slugConflict: owner?.slugConflict ?? false,
            languages,
            nodeIssues: ownBuild ? ownBuild.nodeIssues : {},
            targetTitles,
            codeChanges
        });
    }
}

export const GetMenuBuildStatusBySystemUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuBuildStatusBySystemUseCaseImpl,
    dependencies: [
        GroupMembersRepository,
        ListLatestMenusRepository,
        ListPublishedMenusRepository,
        MenuBuildRepository,
        GroupOwnerRepository,
        GroupRequestRepository,
        BuildTaskStatus,
        BuildFingerprint
    ]
});
