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
    // The ids of the reviewing teams as the form holds them now.
    stepTeamIds: string[];
    teamNames: ReadonlyMap<string, string>;
    members: UserOptionsState;
    target: RuleTargetValue | null;
    references: RuleReferences;
    referencesStatus: ReferencesStatus;
}

export interface RuleTargetOptions {
    // The pools of the reviewing teams, then the members found by the last search.
    options: PickerOption[];
    // The option the picker shows for the saved target; null for none or for an id nobody knows.
    selected: PickerOption | null;
}

export class RuleTargetOption {
    // The picker value of a rule target (R307): `user:<id>` or `team:<id>`.
    public static toId(target: RuleTargetValue): string {
        return `${target.type}:${target.id}`;
    }

    /*
     * The rule target a picker value stands for: the inverse of `toRuleTargetOptionId`, split at the
     * first colon. Null for an unknown type, an empty id or a value with no colon.
     */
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

    /*
     * The options of a rule's `Then assign to` picker and the option of its saved target (R307, R298):
     * `{Team} team pool` per reviewing team (value `team:<id>`), then the members of the reviewing
     * teams (value `user:<id>`, sub line = their team names). A saved target is shown as listed, or, when
     * it left the reviewing teams, as `{Name} (not in reviewing teams)`; a deleted user or team is
     * muted (`Deleted user`, `Deleted team`); an unresolved one shows the neutral label until it
     * resolves. The editor shows no exclusion and no read-access note (Q50).
     */
    public static options(params: RuleTargetOptionsParams): RuleTargetOptions {
        const { stepTeamIds, teamNames, members, target } = params;

        const options: PickerOption[] = [];
        for (const teamId of stepTeamIds) {
            // A deleted team cannot be chosen: its saved target shows as Deleted team.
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

        /*
         * The picker shows the listed option of the chosen id, so a member search that still lists a
         * target who left the reviewing teams would hide the mark: the listed entry takes the selected
         * option's label.
         */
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
        // A deleted team is shown as deleted even while its id is still in the step's teams (Q59.1).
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

        // A user whose teams are unknown (the lookup failed) is not flagged.
        const teamIds = references.userTeamIds.get(target.id);
        if (teamIds === undefined || RuleTargetOption.isInSomeTeam(teamIds, stepTeamIds)) {
            return option;
        }
        return RuleTargetOption.toStaleOption(option);
    }
}
