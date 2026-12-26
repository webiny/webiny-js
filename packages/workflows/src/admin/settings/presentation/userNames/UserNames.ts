import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import type { PickerOptionIcon } from "~/admin/components/picker/PickerOptionIcon.js";
import type { ListWorkflowUsersUseCase } from "~/admin/config/useCases/listWorkflowUsers/abstractions.js";
import type { WorkflowUserList } from "~/admin/editor/domain/types.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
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
    names: UserNames;
    failed: boolean;
    noAccess: boolean;
}

export class UserNames {
    private constructor(private readonly known: ReadonlyMap<string, SettingsUserName>) {}

    static empty(): UserNames {
        return new UserNames(new Map());
    }

    static from(known: ReadonlyMap<string, SettingsUserName>): UserNames {
        return new UserNames(new Map(known));
    }

    get(userId: string): SettingsUserName | undefined {
        return this.known.get(userId);
    }

    missingIds(list: UserListEntry[]): string[] {
        const ids: string[] = [];
        const seen = new Set<string>();
        for (const exclusion of list) {
            const userId = exclusion.userId;
            if (seen.has(userId)) {
                continue;
            }
            seen.add(userId);
            const name = this.known.get(userId);
            if (name !== undefined && name.state !== "unknown") {
                continue;
            }
            ids.push(userId);
        }
        return ids;
    }

    withList(result: WorkflowUserList): UserNames {
        const names = new Map(this.known);
        for (const user of result.users) {
            names.set(user.id, UserNames.foundName(user));
        }
        for (const userId of result.missingIds) {
            names.set(userId, {
                userId,
                label: DELETED_USER_LABEL,
                state: "deleted",
                teamNames: []
            });
        }
        return new UserNames(names);
    }

    withFound(user: WorkflowUserSummary): UserNames {
        const names = new Map(this.known);
        names.set(user.id, UserNames.foundName(user));
        return new UserNames(names);
    }

    withAnswers(answers: UserNamesAnswer[]): AppliedNameAnswers {
        let names = new UserNames(this.known);
        let failed = false;
        for (const answer of answers) {
            if (answer.isOk()) {
                names = names.withList(answer.value);
                continue;
            }
            if (SettingsSaveError.isNotAuthorized(answer.error)) {
                return { names, failed, noAccess: true };
            }
            failed = true;
        }
        return { names, failed, noAccess: false };
    }

    private static foundName(user: WorkflowUserSummary): SettingsUserName {
        return {
            userId: user.id,
            label: user.displayName,
            state: "found",
            teamNames: user.teams.map(team => team.name)
        };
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
