import { createStandardEntity } from "@webiny/db-dynamodb";
import { type ITable } from "@webiny/db-dynamodb";
import type { IEntryEntity } from "./types.js";
import type { IEntryEntityAttributesData } from "./types.js";

interface Params {
    table: ITable;
    entityName: string;
}

export const createEntryEntity = (params: Params): IEntryEntity => {
    const { table, entityName } = params;
    return createStandardEntity<IEntryEntityAttributesData>({
        name: entityName,
        table: table.table
    });
};
