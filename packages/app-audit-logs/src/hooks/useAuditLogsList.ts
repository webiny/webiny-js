import { useCallback } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { useRef } from "react";
import { useState } from "react";
import { useFeature } from "@webiny/app";
import { ListAuditLogsFeature } from "~/features/listAuditLogs/index.js";
import type { IListAuditLogsVariablesWhere } from "~/hooks/graphql.js";
import type { IAuditLog } from "~/types.js";
import type { IAuditLogsMeta } from "~/types.js";
import type { OnDataTableSortingChange } from "@webiny/admin-ui";
import type { DataTableSorting } from "@webiny/admin-ui";

export interface UseAuditLogs {
    isListLoading: boolean;
    isListLoadingMore: boolean;
    records: IAuditLog[];
    meta: IAuditLogsMeta;
    listMoreRecords: () => void;
    setWhere: (where: Partial<IListAuditLogsVariablesWhere>) => void;
    setLimit: (limit: number) => void;
    after?: string;
    sorting: DataTableSorting;
    setSorting: OnDataTableSortingChange;
}

interface ListVariables {
    where: Record<string, unknown>;
    after: string | undefined;
    sort: "ASC" | "DESC";
    limit: number;
}

export const useAuditLogsList = (): UseAuditLogs => {
    const { useCase } = useFeature(ListAuditLogsFeature);

    const [variables, setVariables] = useState<ListVariables>({
        where: {},
        after: undefined,
        sort: "DESC",
        limit: 25
    });

    const [accumulatedRecords, setAccumulatedRecords] = useState<IAuditLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [meta, setMeta] = useState<IAuditLogsMeta>({
        hasMoreItems: false,
        cursor: null
    });

    const resetPagination = useCallback(() => {
        setAccumulatedRecords([]);
        setMeta({ hasMoreItems: false, cursor: null });
    }, []);

    const setWhere = useCallback((where: Partial<IListAuditLogsVariablesWhere>) => {
        setVariables(prev => ({ ...prev, where, after: undefined }));
        resetPagination();
    }, []);

    const setSort = useCallback((sort: "ASC" | "DESC") => {
        setVariables(prev => ({ ...prev, sort, after: undefined }));
        resetPagination();
    }, []);

    const setAfter = useCallback((after?: string) => {
        setVariables(prev => ({ ...prev, after }));
    }, []);

    const setLimit = useCallback((limit: number) => {
        setVariables(prev => ({ ...prev, limit }));
    }, []);

    const [acoSorting, setAcoSorting] = useState<DataTableSorting>([]);

    useEffect(() => {
        const sort = acoSorting[0];
        if (!sort) {
            return;
        }
        setSort(sort.desc ? "DESC" : "ASC");
    }, [acoSorting]);

    const requestIdRef = useRef(0);

    useEffect(() => {
        setLoading(true);
        const requestId = ++requestIdRef.current;

        useCase.execute(variables).then(result => {
            if (requestId !== requestIdRef.current) {
                return;
            }

            if (result.isFail()) {
                console.error(result.error);
                setLoading(false);
                return;
            }

            const { records, meta } = result.value;

            if (variables.after) {
                setAccumulatedRecords(prev => [...prev, ...records]);
            } else {
                setAccumulatedRecords(records);
            }

            setMeta(meta);
            setLoading(false);
        });
    }, [variables]);

    const sorting = useMemo((): DataTableSorting => {
        return [
            {
                id: "createdOn",
                desc: variables.sort === "DESC"
            }
        ];
    }, [variables.sort]);

    return {
        isListLoading: loading,
        records: accumulatedRecords,
        meta,
        listMoreRecords: () => {
            if (!loading && meta.cursor) {
                setAfter(meta.cursor);
            }
        },
        setWhere,
        sorting,
        setSorting: setAcoSorting,
        setLimit,
        isListLoadingMore: loading && !!variables.after
    };
};
