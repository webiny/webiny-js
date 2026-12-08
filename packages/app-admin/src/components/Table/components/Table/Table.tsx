import React, { useEffect } from "react";
import { useMemo } from "react";
import type { DataTableSorting } from "@webiny/admin-ui";
import type { OnDataTableSortingChange } from "@webiny/admin-ui";
import { Column } from "./Columns/index.js";
import { ColumnsPresenter } from "./Columns/index.js";
import { columnsRepositoryFactory } from "./Columns/index.js";
import { ColumnsVisibilityDecorator } from "./ColumnVisibility/index.js";
import { ColumnsVisibilityPresenter } from "./ColumnVisibility/index.js";
import { ColumnsVisibilityUpdater } from "./ColumnVisibility/index.js";
import { columnsVisibilityRepositoryFactory } from "./ColumnVisibility/index.js";
import { ColumnsVisibilityLocalStorageGateway } from "./gateways/index.js";
import { TablePresenter } from "./TablePresenter.js";
import { TableInner } from "./TableInner.js";
import type { TableRow } from "../../table.types.js";
import { ColumnConfig } from "~/config/table/Column.js";
import { useLocalStorage } from "@webiny/app";

export interface TableProps<T> {
    columns: ColumnConfig[];
    data: T[];
    loading?: boolean;
    nameColumnId?: string;
    namespace: string;
    onSelectRow?: (rows: T[] | []) => void;
    onSortingChange: OnDataTableSortingChange;
    onToggleRow?: (row: T) => void;
    selected: TableRow[];
    sorting: DataTableSorting;
}

export const Table = <T extends TableRow>({ columns, namespace, ...props }: TableProps<T>) => {
    const localStorage = useLocalStorage();

    const columnsRepo = useMemo(() => {
        return columnsRepositoryFactory.getRepository(
            namespace,
            columns.map(column => Column.createFromConfig(column))
        );
    }, [namespace, columns]);

    const visibilityRepo = useMemo(() => {
        const columnsVisibilityLocalStorage = new ColumnsVisibilityLocalStorageGateway(
            localStorage,
            namespace
        );

        return columnsVisibilityRepositoryFactory.getRepository(
            namespace,
            columnsVisibilityLocalStorage
        );
    }, [namespace]);

    const repo = useMemo(() => {
        return new ColumnsVisibilityDecorator(visibilityRepo, columnsRepo);
    }, [visibilityRepo, columnsRepo]);

    const columnsVisibilityUpdater = new ColumnsVisibilityUpdater(visibilityRepo);

    const columnsPresenter = useMemo(() => new ColumnsPresenter(repo), [repo]);

    const columnsVisibilityPresenter = useMemo(
        () => new ColumnsVisibilityPresenter(columnsPresenter),
        [columnsPresenter]
    );

    const tablePresenter = useMemo<TablePresenter>(() => {
        return new TablePresenter();
    }, []);

    useEffect(() => {
        columnsPresenter.init();
    }, [columnsPresenter]);

    return (
        <TableInner
            {...props}
            columnsPresenter={columnsPresenter}
            columnsVisibilityPresenter={columnsVisibilityPresenter}
            tablePresenter={tablePresenter}
            columnsVisibilityUpdater={columnsVisibilityUpdater}
        />
    );
};
