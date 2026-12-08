import React from "react";
import { AcoConfig } from "@webiny/app-aco";
import { type TableSortingConfig as SortingConfig } from "@webiny/app-aco";

const { Table } = AcoConfig;

export type { SortingConfig };

type SortingProps = React.ComponentProps<typeof AcoConfig.Table.Sorting>;

export const Sorting = (props: SortingProps) => {
    return <Table.Sorting {...props} />;
};
