import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import type { WorkflowTeamSummary } from "~/admin/editor/domain/types.js";
import { STEP_FORM_MESSAGES } from "./stepFormMessages.js";
import type { AppFolder } from "~/admin/editor/domain/types.js";
import type { PickerOptionIcon } from "~/admin/components/picker/PickerOptionIcon.js";
import type { ReferenceKind } from "~/admin/editor/model/rules/ReferenceLabel.js";
import type { ReferenceLabel } from "~/admin/editor/model/rules/ReferenceLabel.js";
import type { ReferencesStatus } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";
import { PICKER_LOADING_LABEL } from "~/admin/components/picker/pickerTexts.js";
import type { FolderOptionsState } from "~/admin/editor/presentation/referenceOptions/abstractions.js";

export interface ReferenceSelectionParams {
    id: string | null;
    kind: ReferenceKind;
    // The options a picker already knows: a pick, the search results, the chosen items.
    known: PickerOption[];
    references: RuleReferences;
    referencesStatus: ReferencesStatus;
}

export class StepFormPickerOption {
    private static readonly NO_TEAM_NAMES: ReadonlyMap<string, string> = new Map();

    // A found user or team row shows only its name (design Picker); a found folder keeps its icon.
    private static readonly FOUND_ICON: Record<ReferenceKind, PickerOptionIcon | null> = {
        user: null,
        team: null,
        folder: "folder"
    };

    /*
     * A user as a picker option (R307): the display name, no icon (design Picker) and, when the names of the
     * user's teams are known, the sub line `Team A, Team B`. The sub line lists only the teams whose
     * name is in `teamNames`, in the order of the user's team ids.
     */
    public static forUser(
        user: WorkflowUserSummary,
        teamNames: ReadonlyMap<string, string> = StepFormPickerOption.NO_TEAM_NAMES
    ): PickerOption {
        const names: string[] = [];
        for (const teamId of user.teamIds) {
            const name = teamNames.get(teamId);
            if (name !== undefined) {
                names.push(name);
            }
        }

        let description: string | null = null;
        if (names.length > 0) {
            description = names.join(", ");
        }

        return {
            id: user.id,
            label: user.displayName,
            description,
            warning: null,
            muted: false,
            disabled: false,
            icon: null,
            note: null
        };
    }

    // A team as a picker option, without an icon (design Picker); a team with no members carries the chip warning (R282).
    public static forTeam(team: WorkflowTeamSummary): PickerOption {
        let warning: string | null = null;
        if (team.memberCount === 0) {
            warning = STEP_FORM_MESSAGES.teamHasNoMembers;
        }
        return {
            id: team.id,
            label: team.name,
            description: null,
            warning,
            muted: false,
            disabled: false,
            icon: null,
            note: null
        };
    }

    // A folder as a picker option (R292, R307): the path is the label, with the `folder` icon.
    public static forFolder(folder: AppFolder): PickerOption {
        return {
            id: folder.id,
            label: folder.path,
            description: null,
            warning: null,
            muted: false,
            disabled: false,
            icon: "folder",
            note: null
        };
    }

    /*
     * A saved reference as the option a picker shows for it (R298, D117). The label is the
     * `ReferenceLabel`'s (the name, or `Deleted user`, `Deleted team`, `Deleted folder`, `Restricted
     * folder`); this function adds how the state looks: a deleted user or team is muted with
     * `person_off` or `group_off`, a deleted folder is plain (design ED:772), a restricted folder is
     * muted and disabled with `lock`.
     */
    public static forReference(label: ReferenceLabel, kind: ReferenceKind): PickerOption {
        const base = {
            id: label.id,
            label: label.label,
            description: null,
            warning: null,
            note: null
        };

        if (label.state === "found") {
            return {
                ...base,
                muted: false,
                disabled: false,
                icon: StepFormPickerOption.FOUND_ICON[kind]
            };
        }
        if (label.state === "restricted") {
            return { ...base, muted: true, disabled: true, icon: "lock" };
        }
        if (kind === "user") {
            return { ...base, muted: true, disabled: false, icon: "person_off" };
        }
        if (kind === "team") {
            return { ...base, muted: true, disabled: false, icon: "group_off" };
        }
        return { ...base, muted: false, disabled: false, icon: null };
    }

    /*
     * Client-side search over a complete list (R292): the options whose label contains the text,
     * case-insensitively, in their order; a blank text returns the list.
     */
    public static filter(options: PickerOption[], query: string): PickerOption[] {
        const needle = query.trim().toLowerCase();
        if (needle === "") {
            return options;
        }
        return options.filter(option => option.label.toLowerCase().includes(needle));
    }

    /*
     * The option a picker shows for a saved id (R298, D117): a known option first (a picked value is
     * known locally and is never re-resolved), else the resolved reference of its kind, else the
     * neutral label while unresolved, else null (the picker shows `Unknown item`).
     */
    public static selection(params: ReferenceSelectionParams): PickerOption | null {
        const { id, kind, known, references, referencesStatus } = params;
        if (id === null) {
            return null;
        }

        const option = known.find(item => item.id === id);
        if (option !== undefined) {
            return option;
        }

        let labels = references.users;
        if (kind === "team") {
            labels = references.teams;
        }
        if (kind === "folder") {
            labels = references.folders;
        }
        const label = labels.get(id);
        if (label !== undefined) {
            return StepFormPickerOption.forReference(label, kind);
        }

        return StepFormPickerOption.unresolved(id, referencesStatus);
    }

    /*
     * What a picker shows for a saved id that no reference map knows (R298): while the resolution
     * runs, or after it failed, the neutral muted label `Searching…` under the id (the failure shows
     * the banner and a retry; the ids stay neutral until it resolves them); once the resolution
     * settled, null, and the picker shows `Unknown item` with `This item no longer exists.`.
     */
    public static unresolved(id: string, status: ReferencesStatus): PickerOption | null {
        if (!status.loading && !status.failed) {
            return null;
        }
        return {
            id,
            label: PICKER_LOADING_LABEL,
            description: null,
            warning: null,
            muted: true,
            disabled: false,
            icon: null,
            note: null
        };
    }

    /*
     * The names of the teams the form knows by id (R307): the team search results, the chosen teams
     * (their labels win) and the found rule teams. A deleted team has no name to show.
     */
    public static teamNames(
        options: PickerOption[],
        selected: PickerOption[],
        references: RuleReferences
    ): ReadonlyMap<string, string> {
        const names = new Map<string, string>();
        for (const option of options) {
            names.set(option.id, option.label);
        }
        references.teams.forEach((label, id) => {
            if (label.state === "found") {
                names.set(id, label.label);
            }
        });
        for (const option of selected) {
            names.set(option.id, option.label);
        }
        return names;
    }

    /*
     * True for a folder id the admin's folder list does not contain whose reference resolved as
     * restricted (R292, QBZ-15): the condition is kept as stored and its picker is disabled. A listed
     * folder is never restricted.
     */
    public static isRestrictedFolder(
        folderId: string | null,
        folders: FolderOptionsState,
        references: RuleReferences
    ): boolean {
        if (folderId === null) {
            return false;
        }
        const listed = folders.items.some(folder => folder.id === folderId);
        if (listed) {
            return false;
        }
        const reference = references.folders.get(folderId);
        return reference !== undefined && reference.state === "restricted";
    }
}
