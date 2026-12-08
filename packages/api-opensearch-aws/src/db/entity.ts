import { createEntity } from "@webiny/db-dynamodb";
import { type ITable } from "@webiny/db-dynamodb";
import { standardEntityAttributes } from "@webiny/db-dynamodb";
import type { IOpenSearchEntity } from "~/db/types.js";
import type { IOpenSearchEntityAttributes } from "~/db/types.js";

export interface ICreateOpenSearchEntityParams {
    table: ITable;
    entityName: string;
}

export const createOpenSearchEntity = (
    params: ICreateOpenSearchEntityParams
): IOpenSearchEntity => {
    const { table, entityName } = params;
    return createEntity<IOpenSearchEntityAttributes>({
        name: entityName,
        table: table.table,
        attributes: {
            ...standardEntityAttributes,
            index: {
                type: "string",
                required: true
            }
        }
    });
};
