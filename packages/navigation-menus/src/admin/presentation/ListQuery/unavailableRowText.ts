import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import { operatorLabel } from "~/admin/domain/listQuery/operatorLabels.js";

/** "<label or id> <operator label> is no longer allowed." for an unavailable row. */
export const unavailableRowText = (row: QueryRow, fields: QueryField[]): string => {
    const field = fields.find(item => item.id === row.fieldId);
    const name = field ? field.label : row.fieldId;
    const operator = operatorLabel(field ? field.valueType : "text", row.operator);
    return `${name} ${operator} is no longer allowed.`;
};
