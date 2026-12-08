import React, { useEffect } from "react";
import { useState } from "react";
import { useFeature } from "@webiny/app";
import { Grid } from "@webiny/admin-ui";
import { useBind } from "@webiny/form";
import { useFeatureFlags } from "@webiny/app-admin";
import { UsersTeamsMultiAutocomplete } from "@webiny/app-aco";
import type { FolderLevelPermissionsTarget } from "@webiny/app-aco";
import { ListFolderPermissionsTargetsFeature } from "~/features/listFolderPermissionsTargets/feature.js";
import type { FieldRule } from "~/types.js";
import { FieldPermissionsSelection } from "./FieldPermissionsSelection.js";
import { CannotUsePermissions } from "./CannotUsePermissions.js";

export const PermissionsEditor = () => {
    const featureFlags = useFeatureFlags();
    const { useCase } = useFeature(ListFolderPermissionsTargetsFeature);
    const bind = useBind({ name: "rules" });
    const allRules: FieldRule[] = bind.value || [];
    const accessRules = allRules.filter(r => r.type === "accessControl");
    const otherRules = allRules.filter(r => r.type !== "accessControl");

    const [targetsList, setTargetsList] = useState<FolderLevelPermissionsTarget[]>([]);

    useEffect(() => {
        useCase.execute().then(result => {
            if (result.isFail()) {
                console.error(result.error);
                return;
            }
            setTargetsList(result.value);
        });
    }, []);

    const addPermission = (value: string[]) => {
        const selectedUserOrTeam = value[value.length - 1];
        const newRule: FieldRule = {
            type: "accessControl",
            target: "identity",
            operator: "matches",
            value: selectedUserOrTeam,
            action: "disable"
        };

        bind.onChange([...otherRules, ...accessRules, newRule]);
    };

    const updatePermission = ({ rule: updatedRule }: { rule: FieldRule }) => {
        const updatedAccessRules = accessRules.map(rule => {
            if (rule.value === updatedRule.value) {
                return updatedRule;
            }
            return rule;
        });
        bind.onChange([...otherRules, ...updatedAccessRules]);
    };

    const removeUserTeam = ({ rule: removedRule }: { rule: FieldRule }) => {
        const updatedAccessRules = accessRules.filter(rule => rule.value !== removedRule.value);
        bind.onChange([...otherRules, ...updatedAccessRules]);
    };

    if (!featureFlags.isEnabled("advancedAccessControlLayer.hcmsFieldPermissions")) {
        return (
            <Grid>
                <Grid.Column span={12}>
                    <CannotUsePermissions />
                </Grid.Column>
            </Grid>
        );
    }

    return (
        <Grid>
            <Grid.Column span={12}>
                <UsersTeamsMultiAutocomplete
                    options={targetsList}
                    value={accessRules.map(
                        rule => String(rule.value) as `admin:${string}` | `team:${string}`
                    )}
                    onChange={addPermission}
                />
            </Grid.Column>
            <Grid.Column span={12}>
                <FieldPermissionsSelection
                    rules={accessRules}
                    targetsList={targetsList}
                    onRemoveAccess={removeUserTeam}
                    onUpdatePermission={updatePermission}
                />
            </Grid.Column>
        </Grid>
    );
};
