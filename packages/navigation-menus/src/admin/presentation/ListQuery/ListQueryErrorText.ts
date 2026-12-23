import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import type { ConditionErrors } from "~/admin/domain/listQuery/ConditionErrors.js";
import { OperatorLabel } from "~/admin/domain/listQuery/OperatorLabel.js";
import { CONDITIONS_UNAVAILABLE_TEXT } from "./listQueryTexts.js";

export class ListQueryErrorText {
    public static conditions(
        mapped: ConditionErrors,
        rows: QueryRow[],
        fields: QueryField[]
    ): ConditionErrors {
        const result = { ...mapped.rows };
        for (const row of rows) {
            if (row.unavailable) {
                result[row.key] = ListQueryErrorText.unavailableRow(row, fields);
            }
        }
        const block = mapped.block ? CONDITIONS_UNAVAILABLE_TEXT : null;
        return { rows: result, extra: mapped.extra, block };
    }

    // The quotes keep an operator like "is" from doubling the verb.
    public static unavailableRow(row: QueryRow, fields: QueryField[]): string {
        const field = fields.find(item => item.id === row.fieldId);
        const name = field ? field.label : row.fieldId;
        const operator = OperatorLabel.of(field ? field.valueType : "text", row.operator);
        return `The condition "${name} ${operator}" is no longer allowed.`;
    }

    public static rawWhere(errors: Record<string, string>): string[] {
        const lines: string[] = [];
        for (const [path, message] of Object.entries(errors)) {
            if (path === "where" || path.startsWith("where.")) {
                lines.push(`${path}: ${message}`);
            }
        }
        return lines;
    }
}
