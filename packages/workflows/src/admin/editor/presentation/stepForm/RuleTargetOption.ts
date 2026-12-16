import type { RuleTargetValue } from "~/admin/editor/model/assignment/RuleTargetValue.js";
import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import { PICKER_UNKNOWN_ITEM_LABEL } from "~/admin/components/picker/pickerTexts.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import { ASSIGNMENT_FORM_MESSAGES } from "./assignmentFormMessages.js";
import { StepFormPickerOption } from "./StepFormPickerOption.js";
import type { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";
import type { ReferencesStatus } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { UserOptionsState } from "~/admin/editor/presentation/referenceOptions/abstractions.js";

export interface RuleTargetOptionsParams {
    stepTeamIds: string[];
    teamNames: ReadonlyMap<string, string>;
    members: UserOptionsState;
    target: RuleTargetValue | null;
    references: RuleReferences;
    referencesStatus: ReferencesStatus;
}

export interface RuleTargetOptions {
    options: PickerOption[];
    selected: PickerOption | null;
}

export class RuleTargetOption {
    public static toId(target: RuleTargetValue): string {
        return `${target.type}:${target.id}`;
    }

    public static parse(optionId: string): RuleTargetValue | null {
        const colon = optionId.indexOf(":");
        if (colon === -1) {
            return null;
        }

        const type = optionId.slice(0, colon);
        const id = optionId.slice(colon + 1);
        if (id === "") {
            return null;
        }
        if (type === "user") {
            return { type: "user", id };
        }
        if (type === "team") {
            return { type: "team", id };
        }
        return null;
    }

    public static options(params: RuleTargetOptionsParams): RuleTargetOptions {
        const { stepTeamIds, teamNames, members, target } = params;

        const options: PickerOption[] = [];
        for (const teamId of stepTeamIds) {
            if (params.references.teams.get(teamId)?.state === "deleted") {
                continue;
            }
            const pool = RuleTargetOption.toPoolOption(teamId, teamNames);
            options.push(pool);
        }
        for (const user of members.items) {
            const member = RuleTargetOption.toMemberOption(user, teamNames);
            options.push(member);
        }

        let selected: PickerOption | null = null;
        if (target !== null && target.type === "team") {
            selected = RuleTargetOption.getSelectedTeamTarget(params, target);
        }
        if (target !== null && target.type === "user") {
            selected = RuleTargetOption.getSelectedUserTarget(params, target);
        }

        const chosen = selected;
        if (chosen !== null) {
            const listed = options.findIndex(option => option.id === chosen.id);
            if (listed !== -1) {
                options[listed] = chosen;
            }
        }

        return { options, selected };
    }

    private static toPoolOption(
        teamId: string,
        teamNames: ReadonlyMap<string, string>
    ): PickerOption {
        let name = teamNames.get(teamId);
        if (name === undefined) {
            name = PICKER_UNKNOWN_ITEM_LABEL;
        }
        return {
            id: RuleTargetOption.toId({ type: "team", id: teamId }),
            label: ASSIGNMENT_FORM_MESSAGES.teamPool(name),
            description: null,
            warning: null,
            muted: false,
            disabled: false,
            icon: null,
            note: null
        };
    }

    private static toMemberOption(
        user: WorkflowUserSummary,
        teamNames: ReadonlyMap<string, string>
    ): PickerOption {
        const option = StepFormPickerOption.forUser(user, teamNames);
        return { ...option, id: RuleTargetOption.toId({ type: "user", id: user.id }) };
    }

    private static isInSomeTeam(teamIds: string[], stepTeamIds: string[]): boolean {
        return teamIds.some(teamId => stepTeamIds.includes(teamId));
    }

    private static toStaleOption(option: PickerOption): PickerOption {
        return { ...option, label: ASSIGNMENT_FORM_MESSAGES.notInReviewingTeams(option.label) };
    }

    private static getSelectedTeamTarget(
        params: RuleTargetOptionsParams,
        target: RuleTargetValue
    ): PickerOption | null {
        const { stepTeamIds, teamNames, references, referencesStatus } = params;
        const optionId = RuleTargetOption.toId(target);
        const label = references.teams.get(target.id);
        if (label !== undefined && label.state === "deleted") {
            return { ...StepFormPickerOption.forReference(label, "team"), id: optionId };
        }
        if (stepTeamIds.includes(target.id)) {
            return RuleTargetOption.toPoolOption(target.id, teamNames);
        }
        if (label === undefined) {
            return StepFormPickerOption.unresolved(optionId, referencesStatus);
        }

        const option = { ...StepFormPickerOption.forReference(label, "team"), id: optionId };
        if (label.state === "found") {
            return RuleTargetOption.toStaleOption(option);
        }
        return option;
    }

    private static getSelectedUserTarget(
        params: RuleTargetOptionsParams,
        target: RuleTargetValue
    ): PickerOption | null {
        const { stepTeamIds, teamNames, members, references, referencesStatus } = params;
        const optionId = RuleTargetOption.toId(target);

        const known = [...members.selected, ...members.items].find(user => user.id === target.id);
        if (known !== undefined) {
            const option = RuleTargetOption.toMemberOption(known, teamNames);
            if (RuleTargetOption.isInSomeTeam(known.teamIds, stepTeamIds)) {
                return option;
            }
            return RuleTargetOption.toStaleOption(option);
        }

        const label = references.users.get(target.id);
        if (label === undefined) {
            return StepFormPickerOption.unresolved(optionId, referencesStatus);
        }

        const option = { ...StepFormPickerOption.forReference(label, "user"), id: optionId };
        if (label.state !== "found") {
            return option;
        }

        const teamIds = references.userTeamIds.get(target.id);
        if (teamIds === undefined || RuleTargetOption.isInSomeTeam(teamIds, stepTeamIds)) {
            return option;
        }
        return RuleTargetOption.toStaleOption(option);
    }
}
