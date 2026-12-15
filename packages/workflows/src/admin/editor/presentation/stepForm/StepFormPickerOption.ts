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
    known: PickerOption[];
    references: RuleReferences;
    referencesStatus: ReferencesStatus;
}

export class StepFormPickerOption {
    private static readonly NO_TEAM_NAMES: ReadonlyMap<string, string> = new Map();

    private static readonly FOUND_ICON: Record<ReferenceKind, PickerOptionIcon | null> = {
        user: null,
        team: null,
        folder: "folder"
    };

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

    public static filter(options: PickerOption[], query: string): PickerOption[] {
        const needle = query.trim().toLowerCase();
        if (needle === "") {
            return options;
        }
        return options.filter(option => option.label.toLowerCase().includes(needle));
    }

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
