import React, { useMemo, useState } from "react";
import { DataTable } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import type { DataTableColumns } from "@webiny/admin-ui";
import type { DataTableColumnVisibility } from "@webiny/admin-ui";
import type { DataTableSorting } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { ExclusionRowVm } from "../abstractions.js";
import type { ExclusionsPagePresenter } from "../abstractions.js";
import { SettingsMutedText } from "~/settings/presentation/components/SettingsUserCell.js";
import { SettingsRowActions } from "~/settings/presentation/components/SettingsRowActions.js";
import { SettingsUserCell } from "~/settings/presentation/components/SettingsUserCell.js";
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
 * Every entry of the current tab and filter, in the presenter's order (R322, R323), edge to edge
 * like the Content Reviews list. The list is fully loaded, so the User column sorts on the client
 * through the presenter; the other columns can be hidden from the header's column settings.
 */
export const ExclusionsTable = createReactiveComponent((props: ExclusionsTableProps) => {
    const { presenter } = props;
    const vm = presenter.vm;
    const [columnVisibility, setColumnVisibility] = useState<DataTableColumnVisibility>({});

    const columns = useMemo(() => {
        const result: DataTableColumns<ExclusionsTableEntry> = {
            label: {
                header: EXCLUSIONS_COLUMN_USER,
                cell: row => <SettingsUserCell row={row} />,
                enableSorting: true,
                enableHiding: false,
                size: 280
            },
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
            },
            userId: {
                header: "",
                cell: row => (
                    <SettingsRowActions
                        editable={true}
                        editLabel={row.editLabel}
                        removeLabel={row.removeLabel}
                        editTitle={EXCLUSIONS_EDIT_TITLE}
                        removeTitle={EXCLUSIONS_REMOVE_TITLE}
                        onEdit={() => presenter.openEdit(row.userId)}
                        onRemove={() => presenter.openRemove(row.userId)}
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

    const data = useMemo(() => {
        return vm.rows.map(row => ({ ...row, id: row.userId }));
    }, [vm.rows]);

    const sorting = useMemo<DataTableSorting>(() => {
        return [{ id: "label", desc: vm.sortDirection === "desc" }];
    }, [vm.sortDirection]);

    // Only the User column sorts, ascending or descending, never unsorted.
    const onSortingChange = () => {
        presenter.toggleSort();
    };

    /*
     * A click anywhere on a row opens Edit (the row actions stop their own clicks). `DataTable` rows
     * take no click handler, so the click is read here from the user cell of the clicked row; the
     * header row has no user cell.
     */
    const onClick = (event: React.MouseEvent<HTMLDivElement>) => {
        if (!(event.target instanceof Element)) {
            return;
        }
        const row = event.target.closest("tr");
        const cell = row?.querySelector<HTMLElement>("[data-user-id]");
        const userId = cell?.dataset.userId;
        if (userId) {
            presenter.openEdit(userId);
        }
    };

    return (
        <div data-testid="exclusions-table" onClick={onClick}>
            <DataTable
                columns={columns}
                data={data}
                sorting={sorting}
                onSortingChange={onSortingChange}
                columnVisibility={columnVisibility}
                onColumnVisibilityChange={setColumnVisibility}
            />
        </div>
    );
});
