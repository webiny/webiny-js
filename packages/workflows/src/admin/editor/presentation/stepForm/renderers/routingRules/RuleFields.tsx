import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { Switch } from "@webiny/admin-ui";
import type { PickerSize } from "~/admin/components/picker/PickerSize.js";
import { WorkflowPicker } from "~/admin/components/picker/WorkflowPicker.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { RulePatch } from "~/admin/editor/model/rules/RulePatch.js";
import { ReferenceOptionsPresenterFeature } from "~/admin/editor/presentation/referenceOptions/feature.js";
import { StepDrawerPresenterFeature } from "~/admin/editor/presentation/stepDrawer/feature.js";
import { ASSIGNMENT_FORM_MESSAGES } from "../../assignmentFormMessages.js";
import { FolderPickerControl } from "../../components/FolderPickerControl.js";
import { PickerLoadFailed } from "../../components/PickerLoadFailed.js";
import { UserPickerControl } from "../../components/UserPickerControl.js";
import { getReferenceSelection } from "../../getReferenceSelection.js";
import { getRuleTargetOptions } from "../../getRuleTargetOptions.js";
import { getTeamNames } from "../../getTeamNames.js";
import { isRestrictedFolder } from "../../isRestrictedFolder.js";
import { parseRuleTargetOptionId } from "../../parseRuleTargetOptionId.js";
import { toRuleTargetOptionId } from "../../toRuleTargetOptionId.js";
import type { RuleFieldMessages } from "./RuleFieldMessages.js";

/*
 * The rule fields are the design's compact selects (32px, admin-ui `md`). The optional ones show
 * their `Any…` row as a value, not as placeholder text, and no field has the × button: the `Any…`
 * row clears an optional field, and the target is required.
 */
const RULE_PICKER_SIZE: PickerSize = "md";

export interface RuleFieldsProps {
    rule: RuleValue;
    messages: RuleFieldMessages;
    readOnly: boolean;
    onChange(patch: RulePatch): void;
    onRemoveFolder(): void;
}

/*
 * The five fields of a rule (design 4.2): requester user, requester team, folder with its
 * subfolders flag, and the target. Each reports its edit as a `RulePatch`; the rule itself is
 * never mutated.
 */
export const RuleFields = createReactiveComponent(function RuleFields(props: RuleFieldsProps) {
    const { presenter: referenceOptions } = useFeature(ReferenceOptionsPresenterFeature);
    const { presenter: drawer } = useFeature(StepDrawerPresenterFeature);
    const { rule, messages, readOnly } = props;
    const { assignment, selectedTeams } = drawer.vm;
    const { teams, folders, references, referencesStatus, folderType } = referenceOptions.vm;
    const targetMembers = referenceOptions.getTargetMembers(assignment.stepTeamIds);
    const teamNames = getTeamNames(teams.options, selectedTeams, references);
    const folderId = rule.folder === null ? null : rule.folder.id;
    const restricted = isRestrictedFolder(folderId, folders, references);

    const handleUserChange = (userId: string | null) => {
        props.onChange({ requesterUserId: userId });
    };

    const handleTeamChange = (teamId: string | null) => {
        props.onChange({ requesterTeamId: teamId });
    };

    const handleFolderChange = (newFolderId: string | null) => {
        if (newFolderId === null) {
            props.onChange({ folder: null });
            return;
        }
        let includeDescendants = false;
        if (rule.folder !== null) {
            includeDescendants = rule.folder.includeDescendants;
        }
        props.onChange({
            folder: { id: newFolderId, type: folderType, includeDescendants }
        });
    };

    const handleSubfoldersChange = (checked: boolean) => {
        if (rule.folder === null) {
            return;
        }
        props.onChange({ folder: { ...rule.folder, includeDescendants: checked } });
    };

    const handleTargetChange = (optionId: string | null) => {
        if (optionId === null) {
            props.onChange({ target: null });
            return;
        }
        const target = parseRuleTargetOptionId(optionId);
        props.onChange({ target });
    };

    let teamPicker: React.ReactNode = null;
    if (teams.failed) {
        teamPicker = (
            <PickerLoadFailed
                label={ASSIGNMENT_FORM_MESSAGES.requesterTeamLabel}
                disabled={readOnly}
                error={messages.requesterTeam}
                onRetry={() => {
                    void referenceOptions.retryTeams();
                }}
            />
        );
    } else {
        const known = [...selectedTeams, ...teams.options];
        const selected = getReferenceSelection({
            id: rule.requesterTeamId,
            kind: "team",
            known,
            references,
            referencesStatus
        });
        teamPicker = (
            <WorkflowPicker
                label={ASSIGNMENT_FORM_MESSAGES.requesterTeamLabel}
                placeholder={ASSIGNMENT_FORM_MESSAGES.anyTeam}
                anyLabel={ASSIGNMENT_FORM_MESSAGES.anyTeam}
                value={rule.requesterTeamId}
                selected={selected}
                options={teams.options}
                onSearch={query => referenceOptions.searchTeams(query)}
                onChange={handleTeamChange}
                disabled={readOnly}
                error={messages.requesterTeam}
                icon={"none"}
                size={RULE_PICKER_SIZE}
                anyAsValue
                clearable={false}
            />
        );
    }

    let targetPicker: React.ReactNode = null;
    if (targetMembers.failed) {
        targetPicker = (
            <PickerLoadFailed
                label={ASSIGNMENT_FORM_MESSAGES.targetLabel}
                required
                disabled={readOnly}
                error={messages.target}
                onRetry={() => referenceOptions.retryTargetMembers(assignment.stepTeamIds)}
            />
        );
    } else {
        const targetOptions = getRuleTargetOptions({
            stepTeamIds: assignment.stepTeamIds,
            teamNames,
            members: targetMembers,
            target: rule.target,
            references,
            referencesStatus
        });
        let targetValue: string | null = null;
        if (rule.target !== null) {
            targetValue = toRuleTargetOptionId(rule.target);
        }
        targetPicker = (
            <WorkflowPicker
                label={ASSIGNMENT_FORM_MESSAGES.targetLabel}
                required
                placeholder={ASSIGNMENT_FORM_MESSAGES.targetPlaceholder}
                value={targetValue}
                selected={targetOptions.selected}
                options={targetOptions.options}
                onSearch={query => {
                    referenceOptions.searchTargetMembers(assignment.stepTeamIds, query);
                }}
                onChange={handleTargetChange}
                disabled={readOnly}
                error={messages.target}
                icon={"none"}
                size={RULE_PICKER_SIZE}
                clearable={false}
            />
        );
    }

    const includeDescendants = rule.folder !== null && rule.folder.includeDescendants;

    return (
        <div className={"grid grid-cols-2 gap-md"}>
            <UserPickerControl
                label={ASSIGNMENT_FORM_MESSAGES.requesterUserLabel}
                placeholder={ASSIGNMENT_FORM_MESSAGES.anyUser}
                anyLabel={ASSIGNMENT_FORM_MESSAGES.anyUser}
                value={rule.requesterUserId}
                teamNames={teamNames}
                disabled={readOnly}
                error={messages.requesterUser}
                icon={"none"}
                size={RULE_PICKER_SIZE}
                anyAsValue
                clearable={false}
                onChange={handleUserChange}
            />
            {teamPicker}
            <FolderPickerControl
                label={ASSIGNMENT_FORM_MESSAGES.folderLabel}
                placeholder={ASSIGNMENT_FORM_MESSAGES.anyFolder}
                anyLabel={ASSIGNMENT_FORM_MESSAGES.anyFolder}
                value={folderId}
                disabled={readOnly}
                error={messages.folder}
                size={RULE_PICKER_SIZE}
                anyAsValue
                clearable={false}
                onRemove={props.onRemoveFolder}
                onChange={handleFolderChange}
            />
            <div className={"flex items-end pb-xs"}>
                <Switch
                    id={`${rule.id}-include-subfolders`}
                    label={ASSIGNMENT_FORM_MESSAGES.includeSubfolders}
                    labelPosition={"end"}
                    checked={includeDescendants}
                    disabled={readOnly || rule.folder === null || restricted}
                    onChange={handleSubfoldersChange}
                />
            </div>
            <div className={"col-span-2"}>{targetPicker}</div>
        </div>
    );
});
