import React, { useMemo } from "react";
import { DataTable } from "@webiny/admin-ui";
import type { DataTableColumns } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { SettingsRowActions } from "~/settings/presentation/components/SettingsRowActions.js";
import { SettingsMutedText } from "~/settings/presentation/components/SettingsUserCell.js";
import { SettingsUserCell } from "~/settings/presentation/components/SettingsUserCell.js";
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
            label: {
                header: FORCE_PUBLISH_COLUMN_USER,
                cell: row => <SettingsUserCell row={row} />,
                enableSorting: false,
                enableHiding: false,
                size: 280
            },
            appLabel: {
                header: FORCE_PUBLISH_COLUMN_APP,
                cell: row => <SettingsMutedText muted={false} text={row.appLabel} />,
                enableSorting: false,
                size: 240
            },
            targetsLabel: {
                header: FORCE_PUBLISH_COLUMN_TARGETS,
                cell: row => <SettingsMutedText muted={false} text={row.targetsLabel} />,
                enableSorting: false,
                size: 400
            },
            id: {
                header: "",
                cell: row => (
                    <SettingsRowActions
                        editable={row.editable}
                        editLabel={row.editLabel}
                        removeLabel={row.removeLabel}
                        editTitle={FORCE_PUBLISH_EDIT_TITLE}
                        removeTitle={FORCE_PUBLISH_REMOVE_TITLE}
                        onEdit={() => presenter.openEdit(row.userId, row.app)}
                        onRemove={() => presenter.openRemove(row.userId, row.app)}
                    />
                ),
                enableSorting: false,
                enableHiding: false,
                enableResizing: false,
                truncate: false,
                size: 96
            }
        };
        return result;
    }, [presenter]);

    return (
        <div data-testid="force-publish-table">
            <DataTable columns={columns} data={vm.rows} />
        </div>
    );
});
