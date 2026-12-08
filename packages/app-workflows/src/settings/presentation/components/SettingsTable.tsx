import React, { useMemo } from "react";
import { useState } from "react";
import { DataTable } from "@webiny/admin-ui";
import type { DataTableColumns } from "@webiny/admin-ui";
import type { DataTableColumnVisibility } from "@webiny/admin-ui";
import type { DataTableSorting } from "@webiny/admin-ui";
import type { SettingsUserVm } from "~/settings/presentation/userNames/SettingsUserVm.js";
import { SettingsUserCell } from "./SettingsUserCell.js";

// A row as `DataTable` takes it: the user part with the `id` the table keys rows by.
export interface SettingsTableRow extends SettingsUserVm {
    id: string;
}

export interface SettingsTableProps<TRow extends SettingsTableRow> {
    testId: string;
    // The header of the first column, which shows the user.
    userHeader: string;
    rows: TRow[];
    // The columns between the user column and the actions column. Keep the object stable.
    columns: DataTableColumns<TRow>;
    // The last column. Keep the function stable.
    renderActions(row: TRow): React.ReactNode;
    // With a direction the User column sorts, ascending or descending, never unsorted.
    sortDirection?: "asc" | "desc";
    onToggleSort?(): void;
    // A click anywhere on a row, with the row's user id (the row actions stop their own clicks).
    onRowClick?(userId: string): void;
}

/*
 * The table of a Settings > Workflows list, edge to edge: the user column first, the page's own
 * columns, then the row actions. The list is fully loaded, so the User column sorts on the client
 * through the page; the other columns can be hidden from the header's column settings.
 */
export const SettingsTable = <TRow extends SettingsTableRow>(props: SettingsTableProps<TRow>) => {
    const { testId, userHeader, rows, renderActions, sortDirection, onToggleSort, onRowClick } =
        props;
    const [columnVisibility, setColumnVisibility] = useState<DataTableColumnVisibility>({});

    const columns = useMemo(() => {
        const result: DataTableColumns<TRow> = {
            label: {
                header: userHeader,
                cell: row => <SettingsUserCell row={row} />,
                enableSorting: sortDirection !== undefined,
                enableHiding: false,
                size: 280
            },
            ...props.columns,
            userId: {
                header: "",
                cell: row => renderActions(row),
                enableSorting: false,
                enableHiding: false,
                enableResizing: false,
                truncate: false,
                size: 96
            }
        };
        return result;
    }, [userHeader, props.columns, renderActions, sortDirection]);

    const sorting = useMemo<DataTableSorting | undefined>(() => {
        if (sortDirection === undefined) {
            return undefined;
        }
        return [{ id: "label", desc: sortDirection === "desc" }];
    }, [sortDirection]);

    /*
     * `DataTable` rows take no click handler, so the click is read here from the user cell of the
     * clicked row; the header row has no user cell.
     */
    const onClick = (event: React.MouseEvent<HTMLDivElement>) => {
        if (onRowClick === undefined || !(event.target instanceof Element)) {
            return;
        }
        const row = event.target.closest("tr");
        const cell = row?.querySelector<HTMLElement>("[data-user-id]");
        const userId = cell?.dataset.userId;
        if (userId) {
            onRowClick(userId);
        }
    };

    return (
        <div data-testid={testId} onClick={onClick}>
            <DataTable
                columns={columns}
                data={rows}
                sorting={sorting}
                onSortingChange={onToggleSort}
                columnVisibility={columnVisibility}
                onColumnVisibilityChange={setColumnVisibility}
            />
        </div>
    );
};
