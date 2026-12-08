import React, { useCallback } from "react";
import { useMemo } from "react";
import type { DataTableColumns } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { SettingsMutedText } from "~/settings/presentation/components/SettingsUserCell.js";
import { SettingsRowActions } from "~/settings/presentation/components/SettingsRowActions.js";
import { SettingsTable } from "~/settings/presentation/components/SettingsTable.js";
import type { ForcePublishPagePresenter } from "../abstractions.js";
import type { ForcePublishRowVm } from "../abstractions.js";
import { FORCE_PUBLISH_COLUMN_APP } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_COLUMN_TARGETS } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_COLUMN_USER } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_EDIT_TITLE } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_REMOVE_TITLE } from "../forcePublishCopy.js";

export interface ForcePublishTableProps {
    presenter: ForcePublishPagePresenter.Interface;
}

// One row per user and app, in the order of the stored list.
export const ForcePublishTable = createReactiveComponent((props: ForcePublishTableProps) => {
    const { presenter } = props;
    const vm = presenter.vm;

    const columns = useMemo(() => {
        const result: DataTableColumns<ForcePublishRowVm> = {
            appLabel: {
                header: FORCE_PUBLISH_COLUMN_APP,
                cell: row => <SettingsMutedText muted={false} text={row.appLabel} />,
                size: 240
            },
            targetsLabel: {
                header: FORCE_PUBLISH_COLUMN_TARGETS,
                cell: row => <SettingsMutedText muted={false} text={row.targetsLabel} />,
                size: 400
            }
        };
        return result;
    }, []);

    const renderActions = useCallback(
        (row: ForcePublishRowVm) => {
            return (
                <SettingsRowActions
                    editable={row.editable}
                    editLabel={row.editLabel}
                    removeLabel={row.removeLabel}
                    editTitle={FORCE_PUBLISH_EDIT_TITLE}
                    removeTitle={FORCE_PUBLISH_REMOVE_TITLE}
                    onEdit={() => presenter.openEdit(row.userId, row.app)}
                    onRemove={() => presenter.openRemove(row.userId, row.app)}
                />
            );
        },
        [presenter]
    );

    return (
        <SettingsTable
            testId="force-publish-table"
            userHeader={FORCE_PUBLISH_COLUMN_USER}
            rows={vm.rows}
            columns={columns}
            renderActions={renderActions}
        />
    );
});
