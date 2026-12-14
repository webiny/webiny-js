import React from "react";
import { useId } from "react";
import { Alert } from "@webiny/admin-ui";
import { Checkbox } from "@webiny/admin-ui";
import { FormComponentNote } from "@webiny/admin-ui";
import { SegmentedControl } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { SegmentedControlItemParams } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import { usePermissionValue } from "@webiny/app-admin";
import { changeWorkflowsAccessLevel } from "~/admin/domain/permissions/changeWorkflowsAccessLevel.js";
import { getWorkflowsAccessNote } from "~/admin/domain/permissions/getWorkflowsAccessNote.js";
import { readWorkflowsAccess } from "~/admin/domain/permissions/readWorkflowsAccess.js";
import { writeWorkflowsAccess } from "~/admin/domain/permissions/writeWorkflowsAccess.js";
import { ForcePublishAppsFeature } from "~/admin/settings/apps/feature.js";
import { WORKFLOWS_ACCESS_COPY } from "~/admin/domain/permissions/workflowsAccessCopy.js";
import type { WorkflowsAccess } from "~/admin/domain/permissions/WorkflowsAccess.js";
import type { WorkflowsAccessLevel } from "~/admin/domain/permissions/WorkflowsAccessLevel.js";
import type { WorkflowsForcePublishScopeData } from "~/shared/permissions/WorkflowsForcePublishScopeData.js";

const LEVEL_ITEMS: SegmentedControlItemParams[] = [
    { value: "none", label: WORKFLOWS_ACCESS_COPY.noAccess },
    { value: "full", label: WORKFLOWS_ACCESS_COPY.fullAccess },
    { value: "custom", label: WORKFLOWS_ACCESS_COPY.custom }
];

const toAccessLevel = (selected: string): WorkflowsAccessLevel | null => {
    if (selected === "none" || selected === "full" || selected === "custom") {
        return selected;
    }
    return null;
};

/*
 * The Workflows group of the role form and the API key form (R333, Q60, design DS:103-135). A thin
 * controlled component: the permission list from `usePermissionValue` is the state and the pure
 * functions of `domain/permissions` read and write it. `onChange` runs only on a user action that
 * changes the group, never on mount, so opening a role does not dirty the form and a legacy
 * `{ name: "workflows.*", editor: true }` is rewritten only when the admin changes the group. A `*`
 * or other pattern entry the server matches against `workflows.*` shows as Full with every control
 * disabled. No AACL check: workflows has its own licence.
 */
export const WorkflowsRolePermissions = () => {
    // Per instance, so two forms on one page never share an id.
    const baseId = useId();
    const editorId = `${baseId}-editor`;
    const editorDescriptionId = `${baseId}-editor-description`;
    const reassignId = `${baseId}-reassign`;
    const reassignDescriptionId = `${baseId}-reassign-description`;
    const forcePublishId = `${baseId}-force-publish`;
    const forcePublishDescriptionId = `${baseId}-force-publish-description`;
    const { apps } = useFeature(ForcePublishAppsFeature);
    const { value, onChange } = usePermissionValue();
    const access = readWorkflowsAccess(value);
    const note = getWorkflowsAccessNote(access);

    const changeLevel = (selected: string): void => {
        const level = toAccessLevel(selected);
        if (level === null || access.locked || level === access.level) {
            return;
        }
        const next = changeWorkflowsAccessLevel(access, level);
        const permissions = writeWorkflowsAccess(value, next);
        onChange(permissions);
    };

    const changeEditor = (checked: boolean): void => {
        if (access.locked) {
            return;
        }
        const next: WorkflowsAccess = { ...access, editor: checked };
        const permissions = writeWorkflowsAccess(value, next);
        onChange(permissions);
    };

    const changeReassign = (checked: boolean): void => {
        if (access.locked) {
            return;
        }
        const next: WorkflowsAccess = { ...access, reassign: checked };
        const permissions = writeWorkflowsAccess(value, next);
        onChange(permissions);
    };

    // Ticking gives every registered app all of its targets; unticking removes the scopes.
    const changeForcePublish = (checked: boolean): void => {
        if (access.locked) {
            return;
        }
        let forcePublish: WorkflowsForcePublishScopeData[] | null = null;
        if (checked) {
            forcePublish = apps.map(app => ({ app: app.id, targets: ["*"] }));
        }
        const next: WorkflowsAccess = { ...access, forcePublish };
        const permissions = writeWorkflowsAccess(value, next);
        onChange(permissions);
    };

    // Replaces one app's targets and keeps the scopes of the other apps as they are.
    const changeTargets = (appId: string, targets: string[]): void => {
        if (access.locked || access.forcePublish === null) {
            return;
        }
        const forcePublish = access.forcePublish.filter(scope => scope.app !== appId);
        forcePublish.push({ app: appId, targets });
        const next: WorkflowsAccess = { ...access, forcePublish };
        const permissions = writeWorkflowsAccess(value, next);
        onChange(permissions);
    };

    const getTargets = (appId: string): string[] => {
        const scope = access.forcePublish?.find(item => item.app === appId);
        return scope ? scope.targets : [];
    };

    return (
        <div className={"flex flex-col gap-md pt-md"}>
            <SegmentedControl
                label={WORKFLOWS_ACCESS_COPY.levelLabel}
                items={LEVEL_ITEMS}
                value={access.level}
                disabled={access.locked}
                onChange={changeLevel}
            />
            {access.level === "custom" && (
                <div className={"flex flex-col gap-sm-extra"}>
                    <div className={"flex flex-col gap-xxs"}>
                        <Checkbox
                            id={editorId}
                            label={WORKFLOWS_ACCESS_COPY.editorLabel}
                            checked={access.editor}
                            disabled={access.locked}
                            onChange={changeEditor}
                            aria-describedby={editorDescriptionId}
                        />
                        <FormComponentNote
                            className={"pl-lg mt-0"}
                            text={
                                <Text id={editorDescriptionId} size={"sm"}>
                                    {WORKFLOWS_ACCESS_COPY.editorDescription}
                                </Text>
                            }
                        />
                    </div>
                    <div className={"flex flex-col gap-xxs"}>
                        <Checkbox
                            id={reassignId}
                            label={WORKFLOWS_ACCESS_COPY.reassignLabel}
                            checked={access.reassign}
                            disabled={access.locked}
                            onChange={changeReassign}
                            aria-describedby={reassignDescriptionId}
                        />
                        <FormComponentNote
                            className={"pl-lg mt-0"}
                            text={
                                <Text id={reassignDescriptionId} size={"sm"}>
                                    {WORKFLOWS_ACCESS_COPY.reassignDescription}
                                </Text>
                            }
                        />
                    </div>
                    <div className={"flex flex-col gap-xxs"}>
                        <Checkbox
                            id={forcePublishId}
                            label={WORKFLOWS_ACCESS_COPY.forcePublishLabel}
                            checked={access.forcePublish !== null}
                            disabled={access.locked}
                            onChange={changeForcePublish}
                            aria-describedby={forcePublishDescriptionId}
                        />
                        <FormComponentNote
                            className={"pl-lg mt-0"}
                            text={
                                <Text id={forcePublishDescriptionId} size={"sm"}>
                                    {WORKFLOWS_ACCESS_COPY.forcePublishDescription}
                                </Text>
                            }
                        />
                        {access.forcePublish !== null && (
                            <div className={"flex flex-col gap-sm pl-lg pt-sm"}>
                                {apps.map(app => (
                                    <div key={app.id} className={"flex flex-col gap-xs"}>
                                        <Text size={"sm"} className={"font-semibold"}>
                                            {app.label}
                                        </Text>
                                        <app.TargetsRenderer
                                            value={getTargets(app.id)}
                                            onChange={targets => changeTargets(app.id, targets)}
                                        />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
            {note !== null && (
                <FormComponentNote className={"mt-0"} text={<Text size={"sm"}>{note}</Text>} />
            )}
            <Alert type={"info"} variant={"subtle"} size={"sm"}>
                {WORKFLOWS_ACCESS_COPY.reviewingNote}
            </Alert>
        </div>
    );
};
