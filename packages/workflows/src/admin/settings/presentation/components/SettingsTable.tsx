import React from "react";
import { useMemo } from "react";
import { useState } from "react";
import { DataTable } from "@webiny/admin-ui";
import type { DataTableColumns } from "@webiny/admin-ui";
import type { DataTableColumnVisibility } from "@webiny/admin-ui";
import type { DataTableSorting } from "@webiny/admin-ui";
import type { SettingsUserVm } from "~/admin/settings/presentation/userNames/SettingsUserVm.js";
import { SettingsUserCell } from "./SettingsUserCell.js";

export interface SettingsTableRow extends SettingsUserVm {
    id: string;
}

export interface SettingsTableProps<TRow extends SettingsTableRow> {
    testId: string;
    userHeader: string;
    rows: TRow[];
    columns: DataTableColumns<TRow>;
    renderActions(row: TRow): React.ReactNode;
    sortDirection?: "asc" | "desc";
    onToggleSort?(): void;
    onRowClick?(userId: string): void;
}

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
