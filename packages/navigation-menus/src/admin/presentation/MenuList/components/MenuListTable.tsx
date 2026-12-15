import React from "react";
import { useMemo } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Code } from "@webiny/admin-ui";
import { DataTable } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { DataTableColumns } from "@webiny/admin-ui";
import type { OnDataTableExpandedChange } from "@webiny/admin-ui";
import { useListViewTableProps } from "@webiny/app-admin/components/ListView/index.js";
import type { MenuListPresenter } from "../abstractions.js";
import type { MenuListRow } from "../abstractions.js";
import { MenuStatusCell } from "./MenuStatusCell.js";
import { MenuBuildCell } from "./MenuBuildCell.js";
import { MenuTranslationCell } from "./MenuTranslationCell.js";
import { MenuModifiedCell } from "./MenuModifiedCell.js";
import { MenuRowActions } from "./MenuRowActions.js";

const NAMESPACE = "navigationMenus.menuList";

/** The table rows plus the row menu column. */
interface MenuListTableRow extends MenuListRow {
    actions?: never;
}

const MUTED = "text-neutral-strong";

const getSubRows = (row: MenuListTableRow): MenuListTableRow[] => row.copies;

interface TitleCellProps {
    row: MenuListRow;
}

const TitleCell = ({ row }: TitleCellProps) => {
    const title = row.summary.isRoot ? <strong>{row.title}</strong> : row.title;
    return <Text className={row.context ? MUTED : undefined}>{title}</Text>;
};

export interface MenuListTableProps {
    presenter: MenuListPresenter.Interface;
}

/** Roots with their copies as sub-rows (`getSubRows`), expanded state held by the presenter. */
export const MenuListTable = createReactiveComponent(({ presenter }: MenuListTableProps) => {
    const { vm } = presenter;
    const { loading, sorting, onSortingChange } = useListViewTableProps({ namespace: NAMESPACE });

    const columns: DataTableColumns<MenuListTableRow> = useMemo(
        () => ({
            title: {
                header: "Title",
                cell: (row: MenuListRow) => <TitleCell row={row} />,
                enableSorting: true,
                size: 260
            },
            slug: {
                header: "Identifier",
                cell: (row: MenuListRow) =>
                    row.context ? (
                        <Text className={MUTED}>{row.slug}</Text>
                    ) : (
                        <Code>{row.slug}</Code>
                    ),
                size: 160
            },
            languageLabel: {
                header: "Language",
                cell: (row: MenuListRow) => (
                    <Text className={row.context ? MUTED : undefined}>{row.languageLabel}</Text>
                ),
                size: 140
            },
            status: {
                header: "Status",
                cell: (row: MenuListRow) => <MenuStatusCell row={row} presenter={presenter} />,
                size: 200
            },
            build: {
                header: "Build",
                cell: (row: MenuListRow) => <MenuBuildCell row={row} />,
                size: 180
            },
            translation: {
                header: "Translation",
                cell: (row: MenuListRow) => <MenuTranslationCell row={row} />,
                size: 160
            },
            savedOn: {
                header: "Modified",
                cell: (row: MenuListRow) => <MenuModifiedCell row={row} />,
                enableSorting: true,
                size: 180
            },
            actions: {
                header: " ",
                cell: (row: MenuListRow) => <MenuRowActions row={row} presenter={presenter} />,
                size: 56,
                enableSorting: false,
                enableHiding: false,
                enableResizing: false
            }
        }),
        [presenter]
    );

    const onExpandedChange: OnDataTableExpandedChange = updater => {
        presenter.setExpanded(typeof updater === "function" ? updater(vm.expanded) : updater);
    };

    return (
        <DataTable<MenuListTableRow>
            columns={columns}
            data={vm.list.rows}
            loading={loading}
            sorting={sorting}
            onSortingChange={onSortingChange}
            getSubRows={getSubRows}
            expanded={vm.expanded}
            onExpandedChange={onExpandedChange}
            stickyHeader={true}
        />
    );
});
