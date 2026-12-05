import React, { useMemo } from "react";
import { observer } from "mobx-react-lite";
import { Code, DataTable, Tag, Text } from "@webiny/admin-ui";
import type {
    DataTableColumns,
    DataTableExpanded,
    OnDataTableExpandedChange
} from "@webiny/admin-ui";
import { useListViewTableProps } from "@webiny/app-admin/components/ListView/index.js";
import type { IMenuListPresenter, MenuListRow } from "../abstractions.js";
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

/** A root kept only as context renders muted (designer answer 5). */
const MUTED = "text-neutral-strong";

const getSubRows = (row: MenuListTableRow): MenuListTableRow[] => row.copies;

const copiesLabel = (count: number): string => (count === 1 ? "1 copy" : `${count} copies`);

interface TitleCellProps {
    row: MenuListRow;
}

const TitleCell = ({ row }: TitleCellProps) => {
    const title = row.summary.isRoot ? <strong>{row.title}</strong> : row.title;
    return (
        <>
            <Text className={row.context ? MUTED : undefined}>{title}</Text>
            {row.summary.isRoot && row.summary.copyCount > 0 ? (
                <>
                    {" "}
                    <Tag variant={"neutral-light"} content={copiesLabel(row.summary.copyCount)} />
                </>
            ) : null}
        </>
    );
};

export interface MenuListTableProps {
    presenter: IMenuListPresenter;
}

/** Roots with their copies as sub-rows (`getSubRows`), expanded state held by the presenter. */
export const MenuListTable = observer(({ presenter }: MenuListTableProps) => {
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
                cell: (row: MenuListRow) => <MenuStatusCell row={row} />,
                size: 160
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
        const next: DataTableExpanded =
            typeof updater === "function" ? updater(vm.expanded) : updater;
        if (next !== true) {
            presenter.setExpanded(next);
            return;
        }
        const all: Record<string, boolean> = {};
        for (const row of vm.list.rows) {
            if (row.copies.length > 0) {
                all[row.id] = true;
            }
        }
        presenter.setExpanded(all);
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
