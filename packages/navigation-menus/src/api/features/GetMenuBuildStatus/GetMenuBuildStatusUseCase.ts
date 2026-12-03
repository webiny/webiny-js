import { Result } from "@webiny/feature/api";
import { GetMenuBuildStatusUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { MenuBuildLanguageStatus } from "./abstractions.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { ListPublishedMenusRepository } from "~/api/features/ListPublishedMenus/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { BuildFingerprint } from "~/api/features/BuildFingerprint/abstractions.js";
import { buildKeyRecordId } from "~/api/domain/recordIds.js";
import { OWNER_STALE_AFTER_MS } from "~/api/domain/constants.js";
import type { FingerprintChange } from "~/api/features/BuildFingerprint/abstractions.js";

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

        const buildsResult = await this.builds.getMany(
            latestResult.value.map(item => ({ slug: group.slug, language: item.language }))
        );
        if (buildsResult.isFail()) {
            return Result.fail(buildsResult.error);
        }
        const buildsByRecordId = new Map(
            buildsResult.value.map(build => [buildKeyRecordId(build), build])
        );

        let building = false;
        if (owner && owner.ownerToken && owner.heartbeatAt) {
            const age = Date.now() - new Date(owner.heartbeatAt).getTime();
            if (age < OWNER_STALE_AFTER_MS) {
                building = owner.buildTaskId
                    ? await this.buildTaskStatus.isActive(owner.buildTaskId)
                    : true;
            }
        }
        const outdated = !building && !!request && request.requestId !== owner?.handledRequestId;

        const languages: MenuBuildLanguageStatus[] = latestResult.value.map(item => {
            const build = buildsByRecordId.get(
                buildKeyRecordId({ slug: group.slug, language: item.language })
            );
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

        const requestedBuild = buildsByRecordId.get(
            buildKeyRecordId({ slug: group.slug, language: menu.language })
        );
        const ownBuild =
            requestedBuild && requestedBuild.menuId === menu.menuId ? requestedBuild : null;
        const published = publishedResult.value[0];

        let codeChanges: FingerprintChange[] = [];
        if (ownBuild && published) {
            const current = await this.fingerprint.compute(published);
            codeChanges = this.fingerprint.diff(ownBuild.fingerprint, current);
        }

        return Result.ok({
            building,
            outdated,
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
