import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { ConditionMatch } from "~/admin/domain/listQuery/QueryRow.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import type { ConditionErrors } from "~/admin/domain/listQuery/ConditionErrors.js";
import { WhereErrorPaths } from "~/admin/domain/listQuery/WhereErrorPaths.js";
import { ConditionKey } from "~/admin/domain/listQuery/ConditionKey.js";
import { ConditionInput } from "~/admin/domain/listQuery/ConditionInput.js";
import type { WhereLayout } from "~/admin/domain/listQuery/WhereLayout.js";
import type { WrittenWhere } from "~/admin/domain/listQuery/ListQueryWhere.js";
import { ListQueryWhere } from "~/admin/domain/listQuery/ListQueryWhere.js";
import { QueryRowKey } from "~/admin/domain/listQuery/QueryRowKey.js";
import { EmptyValueText } from "~/admin/domain/listQuery/EmptyValueText.js";
import { MAX_CONDITION_ROWS } from "~/admin/domain/listQuery/maxConditionRows.js";
import type { PendingRow } from "~/admin/domain/listQuery/PendingRow.js";
import { RawWhere } from "~/admin/domain/listQuery/RawWhere.js";
import { RowAvailability } from "~/admin/domain/listQuery/RowAvailability.js";
import type { ListQueryMode } from "./ListQueryMode.js";

export interface ListQueryStateOptions {
    extractFolder: boolean;
    matchFixed: "all" | null;
    onRawCommit?: () => void;
}

type Where = Record<string, unknown> | undefined;

// Its own rows win over a `where` it wrote itself, so an unfilled row survives other edits.
export class ListQueryState {
    private static readonly TOO_COMPLEX_TEXT =
        "These conditions can't be shown as a list. Edit them here.";
    private static readonly NUMBERS_ONLY_TEXT = "Use numbers only.";
    private static readonly RAW_VALIDATION_DELAY = 400;

    public rows: QueryRow[] = [];
    public match: ConditionMatch = "all";
    public mode: ListQueryMode = "conditions";
    public rawText = "";
    public rawError: string | null = null;
    public extra: Record<string, unknown> | null = null;
    public representable = true;
    private fields: QueryField[] | null = null;
    private rawWhere: Where = undefined;
    private inputErrors: Record<string, string> = {};
    private revealed: string[] = [];
    private readLayout: WhereLayout | null = null;
    private edited = false;
    private lastWhere: string | null = null;
    private rawTimer: ReturnType<typeof setTimeout> | null = null;

    public constructor(private readonly options: ListQueryStateOptions) {
        makeAutoObservable<
            ListQueryState,
            | "fields"
            | "rawWhere"
            | "inputErrors"
            | "revealed"
            | "lastWhere"
            | "options"
            | "readLayout"
            | "rawTimer"
        >(this, {
            rows: observableRef,
            extra: observableRef,
            fields: observableRef,
            rawWhere: observableRef,
            inputErrors: observableRef,
            revealed: observableRef,
            readLayout: observableRef,
            lastWhere: false,
            rawTimer: false,
            options: false,
            written: false,
            errorsFor: false
        });
    }

    public get unfinished(): string[] {
        if (this.mode !== "conditions") {
            return [];
        }
        const keys: string[] = [];
        for (const row of this.rows) {
            if (row.filled || row.untouched) {
                continue;
            }
            const field = this.fieldOf(row.fieldId);
            if (field && ConditionInput.kindOf(field, row.operator) !== "none") {
                keys.push(row.key);
            }
        }
        return keys;
    }

    public get pendingRows(): PendingRow[] {
        const pending: PendingRow[] = [];
        this.rows.forEach((row, index) => {
            if (!row.filled && !row.untouched) {
                pending.push({ index, row });
            }
        });
        return pending;
    }

    public get rawNote(): string | null {
        return this.representable ? null : ListQueryState.TOO_COMPLEX_TEXT;
    }

    /*
     * Until an edit, the stored `where` as read: a filter is never rewritten before the editor
     * changes it.
     */
    public written(): WrittenWhere {
        const extra = this.match === "all" ? this.extra : null;
        const written = ListQueryWhere.write(this.rows, this.match, extra);
        if (this.mode === "raw" || !this.representable || !this.edited) {
            return { where: this.rawWhere, layout: this.readLayout ?? written.layout };
        }
        return written;
    }

    // A value the input refused wins on its row.
    public errorsFor(errors: Record<string, string>): ConditionErrors {
        const layout = this.written().layout;
        const result = WhereErrorPaths.map(errors, layout);
        const empty: Record<string, string> = {};
        const unfinished = this.unfinished;
        for (const row of this.rows) {
            if (!this.revealed.includes(row.key) || !unfinished.includes(row.key)) {
                continue;
            }
            const field = this.fieldOf(row.fieldId);
            const kind = field ? ConditionInput.kindOf(field, row.operator) : "none";
            const text = EmptyValueText.for(kind).text;
            if (text) {
                empty[row.key] = text;
            }
        }
        return { ...result, rows: { ...result.rows, ...empty, ...this.inputErrors } };
    }

    public revealEmpty(): void {
        this.revealed = this.unfinished;
        this.rows = this.rows.filter(row => !row.untouched);
    }

    public restore(pending: PendingRow[], reveal: boolean): void {
        const ordered = [...pending].sort((a, b) => a.index - b.index);
        const rows = [...this.rows];
        const restored: string[] = [];
        for (const item of ordered) {
            if (rows.some(row => row.key === item.row.key)) {
                continue;
            }
            let row: QueryRow;
            if (this.fields) {
                row = ListQueryState.markRow(item.row, this.fields);
            } else {
                row = ListQueryState.unmarkRow(item.row);
            }
            const start = Math.max(item.index, 0);
            const index = Math.min(start, rows.length);
            rows.splice(index, 0, row);
            restored.push(row.key);
        }
        this.rows = rows;
        if (reveal) {
            this.revealed = restored;
        }
    }

    public setFields(fields: QueryField[]): void {
        this.fields = fields;
        this.rows = this.rows.map(row => ListQueryState.markRow(row, fields));
    }

    public clearFields(): void {
        this.fields = null;
        this.rows = this.rows.map(row => ListQueryState.unmarkRow(row));
    }

    public sync(where: unknown): void {
        const key = ListQueryWhere.key(where);
        if (this.lastWhere === key) {
            return;
        }
        this.lastWhere = key;
        this.clearRawTimer();
        this.inputErrors = {};
        this.revealed = [];
        this.rawError = null;
        this.rawText = RawWhere.text(where);
        this.apply(where);
        if (!this.representable) {
            this.mode = "raw";
        }
    }

    public reset(): void {
        this.clearRawTimer();
        this.rows = [];
        this.match = "all";
        this.mode = "conditions";
        this.rawText = "";
        this.rawError = null;
        this.extra = null;
        this.representable = true;
        this.rawWhere = undefined;
        this.readLayout = null;
        this.edited = false;
        this.inputErrors = {};
        this.revealed = [];
        this.lastWhere = ListQueryWhere.key(undefined);
    }

    public addRow(): void {
        const field = (this.fields ?? []).find(item => item.operators.length > 0);
        if (!field || this.rows.length >= MAX_CONDITION_ROWS) {
            return;
        }
        const row: QueryRow = {
            key: QueryRowKey.create(),
            fieldId: field.id,
            operator: field.operators[0],
            value: null,
            filled: false,
            unavailable: null,
            untouched: true
        };
        this.rows = [...this.rows, row];
    }

    public removeRow(key: string): void {
        this.rows = this.rows.filter(row => row.key !== key);
        this.clearInputError(key);
        this.changed();
    }

    public setField(key: string, fieldId: string): void {
        const field = this.fieldOf(fieldId);
        if (!field || field.operators.length === 0) {
            return;
        }
        this.updateRow(key, {
            fieldId,
            operator: field.operators[0],
            value: null,
            filled: false,
            unavailable: null,
            untouched: false,
            input: undefined
        });
        this.clearInputError(key);
        this.changed();
    }

    public setOperator(key: string, operator: string): void {
        const row = this.rows.find(item => item.key === key);
        const field = row ? this.fieldOf(row.fieldId) : null;
        if (!row || !field) {
            return;
        }
        const before = ConditionInput.kindOf(field, row.operator);
        const after = ConditionInput.kindOf(field, operator);
        const unavailable = RowAvailability.of(field.id, operator, this.fields ?? []);
        if (after === "none") {
            this.updateRow(key, {
                operator,
                value: null,
                filled: true,
                unavailable,
                untouched: false,
                input: undefined
            });
        } else if (before !== after) {
            this.updateRow(key, {
                operator,
                value: null,
                filled: false,
                unavailable,
                untouched: false,
                input: undefined
            });
        } else {
            this.updateRow(key, { operator, unavailable, untouched: false });
        }
        this.clearInputError(key);
        this.changed();
    }

    public setValue(key: string, input: unknown): void {
        const row = this.rows.find(item => item.key === key);
        const field = row ? this.fieldOf(row.fieldId) : null;
        if (!row || !field) {
            return;
        }
        const value = ConditionInput.toValue(field, row.operator, input);
        this.updateRow(key, {
            value: value ?? null,
            filled: value !== undefined,
            untouched: false,
            input
        });
        const kind = ConditionInput.kindOf(field, row.operator);
        const refused = Array.isArray(input) && input.length > 0 && value === undefined;
        if (kind === "numberList" && refused) {
            this.inputErrors = { ...this.inputErrors, [key]: ListQueryState.NUMBERS_ONLY_TEXT };
        } else {
            this.clearInputError(key);
        }
        this.changed();
    }

    public setMatch(match: ConditionMatch): void {
        if (match === "any" && (this.options.matchFixed === "all" || this.extra)) {
            return;
        }
        this.match = match;
        this.changed();
    }

    public setExtra(extra: Record<string, unknown> | null): void {
        this.extra = extra ? { ...extra } : null;
        if (extra) {
            this.match = "all";
        }
        this.changed();
    }

    public setMode(mode: ListQueryMode): void {
        if (mode === this.mode) {
            return;
        }
        this.clearRawTimer();
        if (mode === "conditions") {
            if (!this.representable) {
                return;
            }
            this.mode = "conditions";
            this.rawError = null;
            this.remember();
            return;
        }
        const written = this.written();
        const where = written.where;
        this.rawWhere = where;
        this.readLayout = written.layout;
        this.edited = false;
        this.rawText = RawWhere.text(where);
        this.rawError = null;
        this.mode = "raw";
    }

    public setRawText(text: string): void {
        this.rawText = text;
        this.clearRawTimer();
        this.rawTimer = setTimeout(() => this.validateRaw(), ListQueryState.RAW_VALIDATION_DELAY);
    }

    public validateRaw(): void {
        this.rawTimer = null;
        const result = RawWhere.parse(this.rawText);
        if (!result.ok) {
            this.rawError = result.error;
            return;
        }
        this.applyParsed(result.where);
        this.options.onRawCommit?.();
    }

    public dispose(): void {
        this.clearRawTimer();
    }

    private clearRawTimer(): void {
        if (this.rawTimer !== null) {
            clearTimeout(this.rawTimer);
            this.rawTimer = null;
        }
    }

    public commitRaw(): void {
        this.clearRawTimer();
        const result = RawWhere.parse(this.rawText);
        if (!result.ok) {
            this.rawError = result.error;
            return;
        }
        this.applyParsed(result.where);
    }

    private applyParsed(where: unknown): void {
        this.rawError = null;
        this.inputErrors = {};
        this.revealed = [];
        this.apply(where);
        this.remember();
    }

    private apply(where: unknown): void {
        this.rawWhere = ListQueryState.isRecord(where) ? { ...where } : undefined;
        const result = ListQueryWhere.read(where, this.fields ?? [], this.options);
        this.edited = false;
        if (!result.representable) {
            this.readLayout = null;
            this.rows = [];
            this.match = "all";
            this.extra = null;
            this.representable = false;
            return;
        }
        if (this.fields) {
            this.rows = result.rows;
        } else {
            this.rows = result.rows.map(row => ListQueryState.unmarkRow(row));
        }
        this.match = result.match;
        this.extra = result.extra;
        this.readLayout = result.layout;
        this.representable = true;
    }

    private fieldOf(fieldId: string): QueryField | null {
        return (this.fields ?? []).find(field => field.id === fieldId) ?? null;
    }

    private updateRow(key: string, changes: Partial<QueryRow>): void {
        this.rows = this.rows.map(row => (row.key === key ? { ...row, ...changes } : row));
    }

    private clearInputError(key: string): void {
        if (!(key in this.inputErrors)) {
            return;
        }
        const errors = { ...this.inputErrors };
        delete errors[key];
        this.inputErrors = errors;
    }

    private changed(): void {
        this.edited = true;
        this.remember();
    }

    private remember(): void {
        const where = this.written().where;
        this.lastWhere = ListQueryWhere.key(where);
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }

    private static markRow(row: QueryRow, fields: QueryField[]): QueryRow {
        if (!row.filled) {
            const unavailable = RowAvailability.of(row.fieldId, row.operator, fields);
            return { ...row, unavailable };
        }
        const key = ConditionKey.of(row.fieldId, row.operator);
        const parsed = ConditionKey.read(key, row.value, fields);
        return { ...row, ...parsed };
    }

    private static unmarkRow(row: QueryRow): QueryRow {
        return { ...row, unavailable: null };
    }
}
