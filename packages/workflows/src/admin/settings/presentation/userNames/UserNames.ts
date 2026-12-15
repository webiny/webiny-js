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

// A row of a settings list that names a user: an exclusion, a publishing override.
export interface UserListEntry {
    userId: string;
}

export type UserNamesAnswer = Awaited<ListWorkflowUsersUseCase.Return>;

export interface AppliedNameAnswers {
    names: Map<string, SettingsUserName>;
    // A chunk failed: the page shows the names banner.
    failed: boolean;
    // A chunk answered `NotAuthorized`: the page shows no access.
    noAccess: boolean;
}

export class UserNames {
    /*
     * The distinct user ids of the list the page still has to name (R321): no name yet, or still
     * `unknown` after a failed lookup. Found and deleted users are never asked again.
     */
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

    /*
     * Asks `listUsers({ ids })` for the ids in chunks of 200, concurrently, and answers every chunk's
     * `Result`: a failed chunk leaves its ids unknown to the caller (R321).
     */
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

    /*
     * The known names plus one `listUsers({ ids })` answer (R321, D117): a returned user is found
     * with its display name, an id in `missingIds` is `Deleted user`. Returns a new map.
     */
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

    // The known names plus the answers of a lookup, one `Result` per chunk (R321).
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

    // A user the page has no name for yet: the row shows the raw id (R321).
    static unknown(userId: string): SettingsUserName {
        return { userId, label: userId, state: "unknown", teamNames: [] };
    }

    /*
     * A user of the list as a picker option, for the locked User field of the
     * Edit dialog (R332, QBZ-91): a deleted user is muted with `person_off`.
     */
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

    /*
     * A user search result of an Add dialog (R324, Q64): the user's teams as the description. A user
     * who cannot be picked (already in the list) is listed disabled with the given note.
     */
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

    /*
     * The user part of a table row: the label (muted with a sub line when deleted, else the team names
     * as the sub line) and the avatar initials of a found user; the rest show an icon avatar.
     */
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

    /*
     * The avatar initials of a display name: the first letters of the first and the last word, or the
     * first two letters of a one-word name, upper-cased. An empty name has none.
     */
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
