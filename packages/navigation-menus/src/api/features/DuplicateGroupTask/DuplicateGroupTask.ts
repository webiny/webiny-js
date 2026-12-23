import "@webiny/background-tasks/api/types.js";
import { forEachWithConcurrency } from "@webiny/utils";
import { TaskDefinition } from "@webiny/api-core/exports/api/tasks.js";
import { TaskHandler } from "@webiny/api-core/exports/api/tasks.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { GroupMembersRepository } from "~/api/features/GroupMembers/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { CreateMenuRepository } from "~/api/features/CreateMenu/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { NAVIGATION_MENUS_DUPLICATE_GROUP_TASK } from "~/api/domain/constants.js";
import { DuplicateMenuId } from "~/api/domain/DuplicateMenuId.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { DuplicateGroupTaskInput } from "./types.js";
import type { DuplicateGroupTaskOutput } from "./types.js";

type IRunParams = TaskHandler.RunParams<DuplicateGroupTaskInput, DuplicateGroupTaskOutput>;

const SLICE_SIZE = 10;
const CONCURRENCY = 5;

/** A copy of the old group whose menu or record in the new group is missing. */
interface IPendingCopy {
    /** The copy's id in the new group. */
    menuId: string;
    oldRecord: NavigationMenuSettingsRecord;
    oldMenu: StoredNavigationMenu;
    createMenu: boolean;
    createRecord: boolean;
}

class DuplicateGroupTaskHandlerImpl implements TaskHandler.Interface<
    DuplicateGroupTaskInput,
    DuplicateGroupTaskOutput
> {
    public constructor(
        private readonly groups: MenuGroupRepository.Interface,
        private readonly groupMembers: GroupMembersRepository.Interface,
        private readonly listLatestMenus: ListLatestMenusRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly createMenu: CreateMenuRepository.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async run(params: IRunParams) {
        const { input, controller } = params;
        const { groupId } = input;

        // Every storage failure continues: a rerun reads what exists and goes on from there.
        const groupResult = await this.groups.get(groupId);
        if (groupResult.isFail()) {
            this.logger.error(
                { error: groupResult.error, groupId },
                "Could not read a duplicated menu group."
            );
            return controller.response.continue({ groupId });
        }
        const group = groupResult.value;
        if (!group || !group.duplicating) {
            return controller.response.done();
        }

        let members: NavigationMenuSettingsRecord[] = [];
        if (group.duplicateOf) {
            const membersResult = await this.groupMembers.execute(group.duplicateOf);
            if (membersResult.isFail()) {
                this.logger.error(
                    { error: membersResult.error, groupId },
                    "Could not read the members of the duplicated menu group."
                );
                return controller.response.continue({ groupId });
            }
            members = membersResult.value;
        }
        // The old root is the new group's root, written by the request.
        const oldCopies = members.filter(record => !!record.source);
        const newIds = oldCopies.map(record =>
            DuplicateMenuId.from(record.menuId, groupId).toString()
        );

        // One read of the old copies and their derived copies, one read of the derived records.
        let menus: StoredNavigationMenu[] = [];
        if (oldCopies.length > 0) {
            const oldCopyIds = oldCopies.map(record => record.menuId);
            const menusResult = await this.listLatestMenus.execute([...oldCopyIds, ...newIds]);
            if (menusResult.isFail()) {
                this.logger.error(
                    { error: menusResult.error, groupId },
                    "Could not read the menus of a duplicated menu group."
                );
                return controller.response.continue({ groupId });
            }
            // The nodes are copied as stored: broken ones stop the run before anything is written.
            const readable = StoredMenuReader.toMenus(menusResult.value);
            if (readable.isFail()) {
                this.logger.error(
                    { error: readable.error, groupId },
                    "A menu of the duplicated menu group cannot be read."
                );
                return controller.response.continue({ groupId });
            }
            menus = menusResult.value;
        }
        let records: NavigationMenuSettingsRecord[] = [];
        if (newIds.length > 0) {
            const recordsResult = await this.settingsRecords.getMany(newIds);
            if (recordsResult.isFail()) {
                this.logger.error(
                    { error: recordsResult.error, groupId },
                    "Could not read the settings records of a duplicated menu group."
                );
                return controller.response.continue({ groupId });
            }
            records = recordsResult.value;
        }

        const menusById = new Map<string, StoredNavigationMenu>();
        for (const menu of menus) {
            menusById.set(menu.menuId, menu);
        }
        const recordedIdsList = records.map(record => record.menuId);
        const recordedIds = new Set(recordedIdsList);

        const copyIds: string[] = [];
        const pending: IPendingCopy[] = [];
        for (const oldRecord of oldCopies) {
            const oldMenu = menusById.get(oldRecord.menuId);
            if (!oldMenu) {
                // Deleted since the members were read.
                continue;
            }
            const menuId = DuplicateMenuId.from(oldRecord.menuId, groupId).toString();
            copyIds.push(menuId);
            const createMenu = !menusById.has(menuId);
            const createRecord = !recordedIds.has(menuId);
            if (createMenu || createRecord) {
                pending.push({ menuId, oldRecord, oldMenu, createMenu, createRecord });
            }
        }

        for (let start = 0; start < pending.length; start += SLICE_SIZE) {
            // The group is read again before each slice: a deleted group gets no more copies.
            // oxlint-disable-next-line no-await-in-loop -- one read per slice of 10 copies.
            const currentResult = await this.groups.get(groupId);
            if (currentResult.isFail()) {
                this.logger.error(
                    { error: currentResult.error, groupId },
                    "Could not read a duplicated menu group again."
                );
                return controller.response.continue({ groupId });
            }
            if (!currentResult.value) {
                return controller.response.done();
            }

            let failed = false;
            // oxlint-disable-next-line no-await-in-loop -- the slices run one after another.
            await forEachWithConcurrency(
                pending.slice(start, start + SLICE_SIZE),
                CONCURRENCY,
                async copy => {
                    if (copy.createMenu) {
                        // The tree as it is: tombstones and sync fields stay; unpublished.
                        const menuResult = await this.createMenu.execute({
                            id: copy.menuId,
                            title: copy.oldMenu.title,
                            language: copy.oldMenu.language,
                            nodes: copy.oldMenu.nodes,
                            settings: copy.oldMenu.settings
                        });
                        if (menuResult.isFail()) {
                            this.logger.error(
                                { error: menuResult.error, groupId, menuId: copy.menuId },
                                "Could not create a copy of a duplicated menu group."
                            );
                            failed = true;
                            return;
                        }
                    }
                    if (copy.createRecord) {
                        const recordResult = await this.settingsRecords.create({
                            menuId: copy.menuId,
                            groupId,
                            source: groupId,
                            syncMode: copy.oldRecord.syncMode
                        });
                        if (recordResult.isFail()) {
                            this.logger.error(
                                { error: recordResult.error, groupId, menuId: copy.menuId },
                                "Could not create the settings record of a duplicated copy."
                            );
                            failed = true;
                        }
                    }
                }
            );
            if (failed) {
                return controller.response.continue({ groupId });
            }
            if (controller.runtime.isCloseToTimeout()) {
                return controller.response.continue({ groupId });
            }
        }

        const updatedResult = await this.groups.update(groupId, { duplicating: false });
        if (updatedResult.isFail()) {
            if (updatedResult.error instanceof NavigationMenuNotFoundError) {
                return controller.response.done();
            }
            this.logger.error(
                { error: updatedResult.error, groupId },
                "Could not finish a duplicated menu group."
            );
            return controller.response.continue({ groupId });
        }

        // The group's records are written: a trigger failure is logged.
        const triggered = await this.triggerGroupBuild.execute({
            groupKeys: [groupId],
            touchedMenuIds: copyIds
        });
        if (triggered.isFail()) {
            this.logger.error(
                { error: triggered.error, groupId },
                "Could not trigger a build after a menu group was duplicated."
            );
        }

        return controller.response.done();
    }
}

const DuplicateGroupTaskHandler = TaskHandler.createImplementation({
    implementation: DuplicateGroupTaskHandlerImpl,
    dependencies: [
        MenuGroupRepository,
        GroupMembersRepository,
        ListLatestMenusRepository,
        MenuSettingsRecordRepository,
        CreateMenuRepository,
        TriggerGroupBuild,
        Logger
    ]
});

class DuplicateGroupTaskDefinition implements TaskDefinition.Interface {
    public readonly id = NAVIGATION_MENUS_DUPLICATE_GROUP_TASK;
    public readonly title = "Duplicate Navigation Menu Group";
    public readonly maxIterations = 50;
    public readonly isPrivate = true;
    public readonly databaseLogs = false;
    public readonly description =
        "Create the language copies of a duplicated navigation menu group in the new group.";
    public readonly selfCleanup = "always";

    handler = DuplicateGroupTaskHandler;
}

export const DuplicateGroupTask = TaskDefinition.createImplementation({
    implementation: DuplicateGroupTaskDefinition,
    dependencies: []
});
