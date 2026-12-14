import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import { OperatorLabel } from "~/admin/domain/listQuery/OperatorLabel.js";

/**
 * `The condition "<label or id> <operator label>" is no longer allowed.` for an unavailable row.
 * The quotes keep an operator like "is" from doubling the verb.
 */
export const unavailableRowText = (row: QueryRow, fields: QueryField[]): string => {
    const field = fields.find(item => item.id === row.fieldId);
    const name = field ? field.label : row.fieldId;
    const operator = OperatorLabel.of(field ? field.valueType : "text", row.operator);
    return `The condition "${name} ${operator}" is no longer allowed.`;
};
