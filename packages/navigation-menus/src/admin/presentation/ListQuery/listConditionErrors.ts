import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import type { ConditionErrors } from "~/admin/domain/listQuery/conditionErrors.js";
import { CONDITIONS_UNAVAILABLE_TEXT } from "./listQueryTexts.js";
import { unavailableRowText } from "./unavailableRowText.js";

/**
 * The mapped condition errors with the bridge wording (Decision 10): an unavailable row gets
 * "<label> <operator> is no longer allowed.", a block error names the area only.
 */
export const listConditionErrors = (
    mapped: ConditionErrors,
    rows: QueryRow[],
    fields: QueryField[]
): ConditionErrors => {
    const result = { ...mapped.rows };
    for (const row of rows) {
        if (row.unavailable) {
            result[row.key] = unavailableRowText(row, fields);
        }
    }
    const block = mapped.block ? CONDITIONS_UNAVAILABLE_TEXT : null;
    return { rows: result, extra: mapped.extra, block };
};
