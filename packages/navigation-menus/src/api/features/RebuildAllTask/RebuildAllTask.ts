import "@webiny/background-tasks/api/types.js";
import { Result } from "@webiny/feature/api";
import { TaskDefinition, TaskHandler } from "@webiny/api-core/exports/api/tasks.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { NAVIGATION_MENUS_REBUILD_ALL_TASK } from "~/api/domain/constants.js";
import { buildKeyRecordId } from "~/api/domain/recordIds.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type {
    RebuildAllOrphanBuild,
    RebuildAllPhase,
    RebuildAllTaskInput,
    RebuildAllTaskOutput
} from "./types.js";

type IRunParams = TaskHandler.RunParams<RebuildAllTaskInput, RebuildAllTaskOutput>;

const DEFAULT_PAGE_SIZE = 50;

/** The progress of one pass; mutated while the pass runs. */
interface IPassState {
    phase: RebuildAllPhase;
    /** An empty string starts at the first page. */
    cursor: string;
    orphanBuilds: RebuildAllOrphanBuild[];
}

interface IPassParams {
    groupKey: string;
    ownerToken: string;
    pageSize: number;
    state: IPassState;
    controller: IRunParams["controller"];
}

/** Every phase is done; the task goes on with step 7. */
interface IPassFinished {
    status: "finished";
}

/** Close to timeout: the task continues with the pass's progress. */
interface IPassContinue {
    status: "continue";
}

/** The owner token is no longer ours: stop without writing. */
interface IPassReleased {
    status: "released";
}

interface IPassFailed {
    status: "failed";
    error: NavigationMenuPersistenceError;
}

type IPassOutcome = IPassFinished | IPassContinue | IPassReleased | IPassFailed;

const now = (): string => new Date().toISOString();

const unique = (values: string[]): string[] => Array.from(new Set(values));

class RebuildAllTaskHandlerImpl implements TaskHandler.Interface<
    RebuildAllTaskInput,
    RebuildAllTaskOutput
> {
    public constructor(
        private readonly owners: GroupOwnerRepository.Interface,
        private readonly requests: GroupRequestRepository.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly builds: MenuBuildRepository.Interface,
        private readonly syncStates: SyncStateRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface
    ) {}

    public async run(params: IRunParams) {
        const { input, controller } = params;
        const { groupKey, ownerToken } = input;
        const pageSize = input.pageSize ?? DEFAULT_PAGE_SIZE;
        let requestId = input.requestId;
        const state: IPassState = {
            phase: input.phase ?? "groups",
            cursor: input.cursor ?? "",
            orphanBuilds: [...(input.orphanBuilds ?? [])]
        };

        // The progress goes out in full: a continue input is merged into the stored one.
        const progress = (released: boolean): RebuildAllTaskInput => ({
            groupKey,
            ownerToken,
            requestId,
            pageSize,
            phase: state.phase,
            cursor: state.cursor,
            orphanBuilds: state.orphanBuilds,
            released
        });

        while (input.released !== true) {
            // 1. Owner and request. The heartbeat update checks the token in the same read.
            const requestResult = await this.requests.get(groupKey);
            if (requestResult.isFail()) {
                // A read or write failed: the next iteration retries with the same progress.
                return controller.response.continue(progress(false));
            }
            const request = requestResult.value;

            const ownerResult = await this.owners.update(
                groupKey,
                { heartbeatAt: now() },
                ownerToken
            );
            if (ownerResult.isFail()) {
                return controller.response.continue(progress(false));
            }
            if (!ownerResult.value) {
                return controller.response.done();
            }

            if (request && request.requestId !== requestId) {
                requestId = request.requestId;
                state.phase = "groups";
                state.cursor = "";
                state.orphanBuilds = [];
            }

            const pass = await this.runPass({ groupKey, ownerToken, pageSize, state, controller });
            if (pass.status === "failed" || pass.status === "continue") {
                return controller.response.continue(progress(false));
            }
            if (pass.status === "released") {
                return controller.response.done();
            }

            // 7. Finish, unless the request changed during the pass.
            const latestResult = await this.requests.get(groupKey);
            if (latestResult.isFail()) {
                return controller.response.continue(progress(false));
            }
            const latest = latestResult.value;
            if (latest && latest.requestId !== requestId) {
                requestId = latest.requestId;
                state.phase = "groups";
                state.cursor = "";
                state.orphanBuilds = [];
                if (controller.runtime.isCloseToTimeout()) {
                    // The next iteration starts a new pass.
                    return controller.response.continue(progress(false));
                }
                continue;
            }

            const releasedResult = await this.owners.update(
                groupKey,
                { ownerToken: null, buildTaskId: null, handledRequestId: requestId ?? null },
                ownerToken
            );
            if (releasedResult.isFail()) {
                return controller.response.continue(progress(false));
            }
            if (!releasedResult.value) {
                return controller.response.done();
            }
            break;
        }

        // A request stored between the last check and the release found a live owner and
        // started no task: start one for it. A failure here continues with `released: true`,
        // so the next iteration repeats only this check.
        const afterResult = await this.requests.get(groupKey);
        if (afterResult.isFail()) {
            return controller.response.continue(progress(true));
        }
        if (afterResult.value && afterResult.value.requestId !== requestId) {
            const ownerAfterResult = await this.owners.get(groupKey);
            if (ownerAfterResult.isFail()) {
                return controller.response.continue(progress(true));
            }
            if (!ownerAfterResult.value?.ownerToken) {
                const triggered = await this.triggerGroupBuild.execute({
                    groupKeys: [groupKey]
                });
                if (triggered.isFail()) {
                    return controller.response.continue(progress(true));
                }
            }
        }

        return controller.response.done();
    }

    /** Runs the phases from the saved progress on, checking close-to-timeout after each page. */
    private async runPass(params: IPassParams): Promise<IPassOutcome> {
        const { groupKey, ownerToken, pageSize, state, controller } = params;

        if (state.phase === "groups") {
            for (;;) {
                const pageResult = await this.groups.listPage(state.cursor || undefined, pageSize);
                if (pageResult.isFail()) {
                    return { status: "failed", error: pageResult.error };
                }
                const page = pageResult.value;

                const triggered = await this.triggerGroupBuild.execute({
                    groupKeys: page.items.map(group => group.groupId)
                });
                if (triggered.isFail()) {
                    return { status: "failed", error: triggered.error };
                }

                state.cursor = page.cursor ?? "";
                if (!page.cursor) {
                    state.phase = "sweep";
                }

                const heartbeat = await this.owners.update(
                    groupKey,
                    { heartbeatAt: now() },
                    ownerToken
                );
                if (heartbeat.isFail()) {
                    return { status: "failed", error: heartbeat.error };
                }
                if (!heartbeat.value) {
                    return { status: "released" };
                }
                if (controller.runtime.isCloseToTimeout()) {
                    return { status: "continue" };
                }
                if (!page.cursor) {
                    break;
                }
            }
        }

        if (state.phase === "sweep") {
            for (;;) {
                const pageResult = await this.builds.listPage(state.cursor || undefined, pageSize);
                if (pageResult.isFail()) {
                    return { status: "failed", error: pageResult.error };
                }
                const page = pageResult.value;

                const groupsResult = await this.groups.getMany(
                    unique(page.items.map(build => build.groupId))
                );
                if (groupsResult.isFail()) {
                    return { status: "failed", error: groupsResult.error };
                }
                const existing = new Set(groupsResult.value.map(group => group.groupId));

                // No deletes while paging: list cursors are offsets.
                const orphans = page.items
                    .filter(build => !existing.has(build.groupId))
                    .map(build => ({
                        menuId: build.menuId,
                        groupId: build.groupId,
                        slug: build.slug,
                        language: build.language
                    }));
                state.orphanBuilds = [...state.orphanBuilds, ...orphans];

                state.cursor = page.cursor ?? "";
                if (!page.cursor) {
                    state.phase = "delete";
                }

                const heartbeat = await this.owners.update(
                    groupKey,
                    { heartbeatAt: now() },
                    ownerToken
                );
                if (heartbeat.isFail()) {
                    return { status: "failed", error: heartbeat.error };
                }
                if (!heartbeat.value) {
                    return { status: "released" };
                }
                if (controller.runtime.isCloseToTimeout()) {
                    return { status: "continue" };
                }
                if (!page.cursor) {
                    break;
                }
            }
        }

        // A new group may have saved its build under an orphan's key since the sweep: only
        // builds that still belong to the gone group are removed.
        const currentResult = await this.builds.getMany(
            state.orphanBuilds.map(build => ({ slug: build.slug, language: build.language }))
        );
        if (currentResult.isFail()) {
            return { status: "failed", error: currentResult.error };
        }
        const orphanGroupByKey = new Map<string, string>();
        for (const orphan of state.orphanBuilds) {
            orphanGroupByKey.set(buildKeyRecordId(orphan), orphan.groupId);
        }
        const stillOrphaned = currentResult.value.filter(
            build => orphanGroupByKey.get(buildKeyRecordId(build)) === build.groupId
        );

        // A menu of an orphan build that another group has taken since loses its sync state
        // too, when it has no settings record any more.
        const orphanMenuIds = unique(state.orphanBuilds.map(build => build.menuId));
        const recordsResult =
            orphanMenuIds.length > 0
                ? await this.settingsRecords.getMany(orphanMenuIds)
                : Result.ok<NavigationMenuSettingsRecord[]>([]);
        if (recordsResult.isFail()) {
            return { status: "failed", error: recordsResult.error };
        }
        const recordedIds = new Set(recordsResult.value.map(record => record.menuId));

        // A sync state goes before the builds of its menu.
        const deletedStatesResult = await this.syncStates.deleteMany(
            unique([
                ...stillOrphaned.map(build => build.menuId),
                ...orphanMenuIds.filter(menuId => !recordedIds.has(menuId))
            ])
        );
        if (deletedStatesResult.isFail()) {
            return { status: "failed", error: deletedStatesResult.error };
        }

        const deletedBuildsResult = await this.builds.deleteMany(
            stillOrphaned.map(build => ({ slug: build.slug, language: build.language }))
        );
        if (deletedBuildsResult.isFail()) {
            return { status: "failed", error: deletedBuildsResult.error };
        }

        state.orphanBuilds = [];

        const heartbeat = await this.owners.update(groupKey, { heartbeatAt: now() }, ownerToken);
        if (heartbeat.isFail()) {
            return { status: "failed", error: heartbeat.error };
        }
        if (!heartbeat.value) {
            return { status: "released" };
        }
        return { status: "finished" };
    }
}

const RebuildAllTaskHandler = TaskHandler.createImplementation({
    implementation: RebuildAllTaskHandlerImpl,
    dependencies: [
        GroupOwnerRepository,
        GroupRequestRepository,
        MenuGroupRepository,
        MenuBuildRepository,
        SyncStateRepository,
        MenuSettingsRecordRepository,
        TriggerGroupBuild
    ]
});

class RebuildAllTaskDefinition implements TaskDefinition.Interface {
    public readonly id = NAVIGATION_MENUS_REBUILD_ALL_TASK;
    public readonly title = "Rebuild All Navigation Menus";
    public readonly maxIterations = 50;
    public readonly isPrivate = true;
    public readonly databaseLogs = false;
    public readonly description =
        "Trigger a build of every navigation menu group and remove builds of groups that no longer exist.";
    public readonly selfCleanup = "always";

    handler = RebuildAllTaskHandler;
}

export const RebuildAllTask = TaskDefinition.createImplementation({
    implementation: RebuildAllTaskDefinition,
    dependencies: []
});
