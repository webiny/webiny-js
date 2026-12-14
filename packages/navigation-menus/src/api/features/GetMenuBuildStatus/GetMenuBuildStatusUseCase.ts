import { Result } from "@webiny/feature/api";
import { GetMenuBuildStatusUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { MenuBuildLanguageStatus } from "./abstractions.js";
import type { MenuBuildStopReason } from "./abstractions.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { ListPublishedMenusRepository } from "~/api/features/ListPublishedMenus/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { BuildFingerprint } from "~/api/features/BuildFingerprint/abstractions.js";
import { BuildRecordId } from "~/api/domain/BuildRecordId.js";
import { GroupOwnerLiveness } from "~/api/domain/GroupOwnerLiveness.js";
import type { FingerprintChange } from "~/api/features/BuildFingerprint/abstractions.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";

class GetMenuBuildStatusUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly getMenu: GetMenuUseCase.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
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
        const detailsResult = await this.getMenu.execute({ menuId: input.menuId });
        if (detailsResult.isFail()) {
            return Result.fail(detailsResult.error);
        }
        const { menu, group } = detailsResult.value;

        const recordsResult = await this.settingsRecords.listByGroup(group.groupId);
        if (recordsResult.isFail()) {
            return Result.fail(recordsResult.error);
        }
        const menuIds = recordsResult.value.map(record => record.menuId);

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
            // A node type's fingerprint reads storage and throws on failure.
            try {
                const current = await this.fingerprint.compute(published);
                codeChanges = this.fingerprint.diff(ownBuild.fingerprint, current);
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
            codeChanges
        });
    }
}

export const GetMenuBuildStatusUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuBuildStatusUseCaseImpl,
    dependencies: [
        GetMenuUseCase,
        MenuSettingsRecordRepository,
        ListLatestMenusRepository,
        ListPublishedMenusRepository,
        MenuBuildRepository,
        GroupOwnerRepository,
        GroupRequestRepository,
        BuildTaskStatus,
        BuildFingerprint
    ]
});
