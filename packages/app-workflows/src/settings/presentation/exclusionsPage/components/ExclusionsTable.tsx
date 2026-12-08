import React, { useCallback } from "react";
import { useMemo } from "react";
import { Tag } from "@webiny/admin-ui";
import type { DataTableColumns } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { SettingsMutedText } from "~/settings/presentation/components/SettingsUserCell.js";
import { SettingsRowActions } from "~/settings/presentation/components/SettingsRowActions.js";
import { SettingsTable } from "~/settings/presentation/components/SettingsTable.js";
import type { ExclusionRowVm } from "../abstractions.js";
import type { ExclusionsPagePresenter } from "../abstractions.js";
import { EXCLUSIONS_COLUMN_REASON } from "../exclusionsCopy.js";
import { EXCLUSIONS_COLUMN_STATUS } from "../exclusionsCopy.js";
import { EXCLUSIONS_COLUMN_UNTIL } from "../exclusionsCopy.js";
import { EXCLUSIONS_COLUMN_USER } from "../exclusionsCopy.js";
import { EXCLUSIONS_EDIT_TITLE } from "../exclusionsCopy.js";
import { EXCLUSIONS_REMOVE_TITLE } from "../exclusionsCopy.js";

export interface ExclusionsTableProps {
    presenter: ExclusionsPagePresenter.Interface;
}

// A row as `DataTable` takes it: the row view model with the `id` the table keys rows by.
interface ExclusionsTableEntry extends ExclusionRowVm {
    id: string;
}

interface ExclusionCellProps {
    row: ExclusionRowVm;
}

// Active as a warning tag, Expired as a neutral tag (R323, QBZ-76).
const ExclusionStatusTag = ({ row }: ExclusionCellProps) => {
    if (row.status === "active") {
        return <Tag variant="warning" content={row.statusLabel} data-status="active" />;
    }

    return <Tag variant="neutral-light" content={row.statusLabel} data-status="expired" />;
};

/*
 * Every entry of the current tab and filter, in the presenter's order (R322, R323). A click
 * anywhere on a row opens Edit. The User column sorts through the presenter.
 */
export const ExclusionsTable = createReactiveComponent((props: ExclusionsTableProps) => {
    const { presenter } = props;
    const vm = presenter.vm;

    const columns = useMemo(() => {
        const result: DataTableColumns<ExclusionsTableEntry> = {
            reason: {
                header: EXCLUSIONS_COLUMN_REASON,
                cell: row => <SettingsMutedText muted={row.reasonMuted} text={row.reason} />,
                size: 400
            },
            untilLabel: {
                header: EXCLUSIONS_COLUMN_UNTIL,
                cell: row => <span title={row.untilTitle}>{row.untilLabel}</span>,
                size: 240
            },
            status: {
                header: EXCLUSIONS_COLUMN_STATUS,
                cell: row => <ExclusionStatusTag row={row} />,
                size: 160
            }
        };
        return result;
    }, []);

    const renderActions = useCallback(
        (row: ExclusionsTableEntry) => {
            return (
                <SettingsRowActions
                    editable={true}
                    editLabel={row.editLabel}
                    removeLabel={row.removeLabel}
                    editTitle={EXCLUSIONS_EDIT_TITLE}
                    removeTitle={EXCLUSIONS_REMOVE_TITLE}
                    onEdit={() => presenter.openEdit(row.userId)}
                    onRemove={() => presenter.openRemove(row.userId)}
                />
            );
        },
        [presenter]
    );

    const rows = useMemo(() => {
        return vm.rows.map(row => ({ ...row, id: row.userId }));
    }, [vm.rows]);

    return (
        <SettingsTable
            testId="exclusions-table"
            userHeader={EXCLUSIONS_COLUMN_USER}
            rows={rows}
            columns={columns}
            renderActions={renderActions}
            sortDirection={vm.sortDirection}
            onToggleSort={() => presenter.toggleSort()}
            onRowClick={userId => presenter.openEdit(userId)}
        />
    );
});
