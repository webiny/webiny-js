import type { QueryField } from "./QueryField.js";
import type { QueryRowUnavailable } from "./QueryRow.js";

export class RowAvailability {
    static of(fieldId: string, operator: string, fields: QueryField[]): QueryRowUnavailable {
        const field = fields.find(item => item.id === fieldId);
        if (!field) {
            return "field";
        }
        if (operator === "empty") {
            return field.emptyOperators && field.operators.includes("eq") ? null : "operator";
        }
        if (operator === "not_empty") {
            return field.emptyOperators && field.operators.includes("not") ? null : "operator";
        }
        return field.operators.includes(operator) ? null : "operator";
    }
}
