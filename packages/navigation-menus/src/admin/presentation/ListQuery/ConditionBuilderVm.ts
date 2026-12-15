import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import type { ConditionErrors } from "~/admin/domain/listQuery/ConditionErrors.js";
import { MAX_CONDITION_ROWS } from "~/admin/domain/listQuery/maxConditionRows.js";
import { ConditionRowVm } from "./ConditionRowVm.js";

/** What `ConditionBuilderVm` is built from. */
export interface ConditionBuilderVmInput {
    fields: QueryField[];
    rows: QueryRow[];
    /** The keys of the rows a save refuses. */
    unfinished: string[];
    errors: ConditionErrors;
    readOnly: boolean;
}

/** The condition rows of a list query and the state of "Add condition". */
export class ConditionBuilderVm {
    private static readonly MAX_CONDITIONS_TEXT = `A rule can have up to ${MAX_CONDITION_ROWS} conditions.`;

    private constructor(private readonly input: ConditionBuilderVmInput) {}

    public static from(input: ConditionBuilderVmInput): ConditionBuilderVm {
        return new ConditionBuilderVm(input);
    }

    public get rows(): ConditionRowVm[] {
        const { fields, errors, unfinished } = this.input;
        return this.input.rows.map((row, index) => {
            const error = errors.rows[row.key] ?? null;
            const rowUnfinished = unfinished.includes(row.key);
            return ConditionRowVm.from({
                index,
                row,
                fields,
                error,
                unfinished: rowUnfinished
            });
        });
    }

    public get blockError(): string | null {
        return this.input.errors.block;
    }

    /** Read-only, at the cap, or no field takes an operator. */
    public get addDisabled(): boolean {
        if (this.input.readOnly || !this.underCap) {
            return true;
        }
        return !this.input.fields.some(field => field.operators.length > 0);
    }

    /** Why "Add condition" is disabled, shown only when the cap is the cause; else null. */
    public get capReason(): string | null {
        if (this.underCap || this.input.readOnly) {
            return null;
        }
        return ConditionBuilderVm.MAX_CONDITIONS_TEXT;
    }

    private get underCap(): boolean {
        return this.input.rows.length < MAX_CONDITION_ROWS;
    }
}
