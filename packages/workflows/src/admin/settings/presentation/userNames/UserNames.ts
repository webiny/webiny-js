import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import type { PickerOptionIcon } from "~/admin/components/picker/PickerOptionIcon.js";
import type { ListWorkflowUsersUseCase } from "~/admin/config/useCases/listWorkflowUsers/abstractions.js";
import type { WorkflowUserList } from "~/admin/editor/domain/types.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import { IdChunks } from "~/admin/editor/presentation/editor/IdChunks.js";
import { USER_IDS_LIMIT } from "~/admin/editor/presentation/editor/constants.js";
import type { SettingsUserName } from "./SettingsUserName.js";
import type { SettingsUserVm } from "./SettingsUserVm.js";
import { SettingsSaveError } from "./SettingsSaveError.js";
import { DELETED_USER_LABEL } from "./userCopy.js";
import { DELETED_USER_SUB_LINE } from "./userCopy.js";

export interface UserListEntry {
    userId: string;
}

export type UserNamesAnswer = Awaited<ListWorkflowUsersUseCase.Return>;

export interface AppliedNameAnswers {
    names: Map<string, SettingsUserName>;
    failed: boolean;
    noAccess: boolean;
}

export class UserNames {
    static lookupIds(
        list: UserListEntry[],
        known: ReadonlyMap<string, SettingsUserName>
    ): string[] {
        const ids: string[] = [];
        const seen = new Set<string>();
        for (const exclusion of list) {
            const userId = exclusion.userId;
            if (seen.has(userId)) {
                continue;
            }
            seen.add(userId);
            const name = known.get(userId);
            if (name !== undefined && name.state !== "unknown") {
                continue;
            }
            ids.push(userId);
        }
        return ids;
    }

    static lookup(
        listWorkflowUsers: ListWorkflowUsersUseCase.Interface,
        ids: string[]
    ): Promise<UserNamesAnswer[]> {
        const chunks = IdChunks.of(ids, USER_IDS_LIMIT);
        const calls = chunks.map(chunk => {
            return listWorkflowUsers.execute({
                search: null,
                ids: chunk,
                teamIds: null,
                limit: null
            });
        });
        return Promise.all(calls);
    }

    static merge(
        known: ReadonlyMap<string, SettingsUserName>,
        result: WorkflowUserList
    ): Map<string, SettingsUserName> {
        const names = new Map(known);
        for (const user of result.users) {
            names.set(user.id, {
                userId: user.id,
                label: user.displayName,
                state: "found",
                teamNames: user.teams.map(team => team.name)
            });
        }
        for (const userId of result.missingIds) {
            names.set(userId, {
                userId,
                label: DELETED_USER_LABEL,
                state: "deleted",
                teamNames: []
            });
        }
        return names;
    }

    static applyAnswers(
        known: ReadonlyMap<string, SettingsUserName>,
        answers: UserNamesAnswer[]
    ): AppliedNameAnswers {
        let names = new Map(known);
        let failed = false;
        for (const answer of answers) {
            if (answer.isOk()) {
                names = UserNames.merge(names, answer.value);
                continue;
            }
            if (SettingsSaveError.isNotAuthorized(answer.error)) {
                return { names, failed, noAccess: true };
            }
            failed = true;
        }
        return { names, failed, noAccess: false };
    }

    static unknown(userId: string): SettingsUserName {
        return { userId, label: userId, state: "unknown", teamNames: [] };
    }

    static option(name: SettingsUserName, description: string | null): PickerOption {
        const deleted = name.state === "deleted";
        let icon: PickerOptionIcon = "person";
        if (deleted) {
            icon = "person_off";
        }
        return {
            id: name.userId,
            label: name.label,
            description,
            warning: null,
            muted: deleted,
            disabled: false,
            icon,
            note: null
        };
    }

    static searchOption(user: WorkflowUserSummary, note: string | null): PickerOption {
        return {
            id: user.id,
            label: user.displayName,
            description:
                user.teams.length > 0 ? user.teams.map(team => team.name).join(", ") : null,
            warning: null,
            muted: false,
            disabled: note !== null,
            icon: null,
            note
        };
    }

    static vm(userId: string, name: SettingsUserName): SettingsUserVm {
        const deleted = name.state === "deleted";

        let subLine: string | null = null;
        if (deleted) {
            subLine = DELETED_USER_SUB_LINE;
        } else if (name.teamNames.length > 0) {
            subLine = name.teamNames.join(", ");
        }

        let initials: string | null = null;
        if (name.state === "found") {
            initials = UserNames.initials(name.label);
        }

        return { userId, label: name.label, muted: deleted, initials, subLine };
    }

    static initials(name: string): string | null {
        const words = name.trim().split(/\s+/).filter(Boolean);
        if (words.length === 0) {
            return null;
        }
        if (words.length === 1) {
            return words[0].slice(0, 2).toUpperCase();
        }
        const first = words[0].charAt(0);
        const last = words[words.length - 1].charAt(0);
        return `${first}${last}`.toUpperCase();
    }
}
