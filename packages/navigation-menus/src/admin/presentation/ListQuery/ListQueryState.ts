import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { ConditionMatch } from "~/admin/domain/listQuery/QueryRow.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import type { ConditionErrors } from "~/admin/domain/listQuery/conditionErrors.js";
import { conditionErrors } from "~/admin/domain/listQuery/conditionErrors.js";
import { conditionKey } from "~/admin/domain/listQuery/conditionKey.js";
import { toConditionValue } from "~/admin/domain/listQuery/conditionValue.js";
import type { WhereLayout } from "~/admin/domain/listQuery/conditionsToWhere.js";
import type { WrittenWhere } from "~/admin/domain/listQuery/conditionsToWhere.js";
import { conditionsToWhere } from "~/admin/domain/listQuery/conditionsToWhere.js";
import { createRowKey } from "~/admin/domain/listQuery/createRowKey.js";
import { EmptyValueText } from "~/admin/domain/listQuery/EmptyValueText.js";
import { MAX_CONDITION_ROWS } from "~/admin/domain/listQuery/maxConditionRows.js";
import type { PendingRow } from "~/admin/domain/listQuery/PendingRow.js";
import { parseRawWhere } from "~/admin/domain/listQuery/parseRawWhere.js";
import { readConditionKey } from "~/admin/domain/listQuery/readConditionKey.js";
import { rowUnavailable } from "~/admin/domain/listQuery/rowUnavailable.js";
import { valueInputKind } from "~/admin/domain/listQuery/valueInputKind.js";
import { whereToConditions } from "~/admin/domain/listQuery/whereToConditions.js";
import type { ListQueryMode } from "./ListQueryMode.js";
import { whereKey } from "./whereKey.js";

const TOO_COMPLEX_TEXT = "These conditions can't be shown as a list. Edit them here.";
const NUMBERS_ONLY_TEXT = "Use numbers only.";

export interface ListQueryStateOptions {
    /** One `{ folderId }` entry or key is kept as `extra` (the page list folder). */
    extractFolder: boolean;
    /** `"all"`: only `all` is offered and a stored `{ OR: [...] }` opens Raw (the page list). */
    matchFixed: "all" | null;
    /** Runs after typing in Raw paused on text that parses and was applied. */
    onRawCommit?: () => void;
}

type Where = Record<string, unknown> | undefined;

const isRecord = (value: unknown): value is Record<string, unknown> => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const prettyJson = (where: unknown): string => {
    if (where === undefined || where === null) {
        return "";
    }
    return JSON.stringify(where, null, 2);
};

/** Recomputes a row's availability against the described fields. */
const markRow = (row: QueryRow, fields: QueryField[]): QueryRow => {
    if (!row.filled) {
        const unavailable = rowUnavailable(row.fieldId, row.operator, fields);
        return { ...row, unavailable };
    }
    const key = conditionKey(row.fieldId, row.operator);
    const parsed = readConditionKey(key, row.value, fields);
    return { ...row, ...parsed };
};

const unmarkRow = (row: QueryRow): QueryRow => ({ ...row, unavailable: null });

// How long typing in Raw must pause before the text is checked.
const RAW_VALIDATION_DELAY = 400;

/**
 * The rows, match and mode of one list form's `where`, owned by the bridge's form presenter. Its
 * own rows win over a `where` it wrote itself, so an unfilled row survives edits of other rows.
 */
export class ListQueryState {
    public rows: QueryRow[] = [];
    public match: ConditionMatch = "all";
    public mode: ListQueryMode = "conditions";
    public rawText = "";
    public rawError: string | null = null;
    public extra: Record<string, unknown> | null = null;
    /** False while the `where` cannot be shown as rows: the Conditions option is disabled. */
    public representable = true;
    /** `null` until the first `setFields`: nothing is marked unavailable before then. */
    private fields: QueryField[] | null = null;
    /** The `where` committed in Raw (or read while not representable), written as it is. */
    private rawWhere: Where = undefined;
    private inputErrors: Record<string, string> = {};
    /** The rows a save found unfinished: their empty value error shows while they stay so. */
    private revealed: string[] = [];
    /** The layout of the stored `where` as read, valid until a row, match or extra edit. */
    private readLayout: WhereLayout | null = null;
    /** A row, match or extra edit since the last read: `written()` then writes the rows. */
    private edited = false;
    /** The `where` last read or written; `null` before the first `sync`. */
    private lastWhere: string | null = null;
    /** The pending raw validation: it runs once typing pauses. */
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

    /**
     * The keys of the rows a save refuses: edited, not filled, and taking a value. Empty in Raw;
     * the rows stay, so they count again after Raw.
     */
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
            if (field && valueInputKind(field, row.operator) !== "none") {
                keys.push(row.key);
            }
        }
        return keys;
    }

    /**
     * The rows edited but not written (not filled, not untouched), in any mode and whether or not
     * their field is known, with their place among the rows.
     */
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
        return this.representable ? null : TOO_COMPLEX_TEXT;
    }

    /**
     * Until an edit, the stored `where` exactly as read (with its stored layout), so a filter is
     * never rewritten before the editor changes it; Raw and a non-representable filter likewise.
     */
    public written(): WrittenWhere {
        const extra = this.match === "all" ? this.extra : null;
        const written = conditionsToWhere(this.rows, this.match, extra);
        if (this.mode === "raw" || !this.representable || !this.edited) {
            return { where: this.rawWhere, layout: this.readLayout ?? written.layout };
        }
        return written;
    }

    /**
     * Maps server errors through the written layout, then the empty value errors of the revealed
     * rows still unfinished; a value the input refused wins on its row.
     */
    public errorsFor(errors: Record<string, string>): ConditionErrors {
        const layout = this.written().layout;
        const result = conditionErrors(errors, layout);
        const empty: Record<string, string> = {};
        const unfinished = this.unfinished;
        for (const row of this.rows) {
            if (!this.revealed.includes(row.key) || !unfinished.includes(row.key)) {
                continue;
            }
            const field = this.fieldOf(row.fieldId);
            const kind = field ? valueInputKind(field, row.operator) : "none";
            const text = EmptyValueText.for(kind).text;
            if (text) {
                empty[row.key] = text;
            }
        }
        return { ...result, rows: { ...result.rows, ...empty, ...this.inputErrors } };
    }

    /** A save: the unfinished rows show their error, the untouched ones are dropped. */
    public revealEmpty(): void {
        this.revealed = this.unfinished;
        this.rows = this.rows.filter(row => !row.untouched);
    }

    /**
     * Puts kept rows back at their places (clamped to the rows there are), skipping a key already
     * shown. With `reveal` their empty value errors show, once their fields are known.
     */
    public restore(pending: PendingRow[], reveal: boolean): void {
        const ordered = [...pending].sort((a, b) => a.index - b.index);
        const rows = [...this.rows];
        const restored: string[] = [];
        for (const item of ordered) {
            if (rows.some(row => row.key === item.row.key)) {
                continue;
            }
            const row = this.fields ? markRow(item.row, this.fields) : unmarkRow(item.row);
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
        this.rows = this.rows.map(row => markRow(row, fields));
    }

    /** Back to "not described" (another model): nothing is marked until the next `setFields`. */
    public clearFields(): void {
        this.fields = null;
        this.rows = this.rows.map(unmarkRow);
    }

    /** Reads `where` unless it is the value this state last read or wrote. */
    public sync(where: unknown): void {
        const key = whereKey(where);
        if (this.lastWhere === key) {
            return;
        }
        this.lastWhere = key;
        this.clearRawTimer();
        this.inputErrors = {};
        this.revealed = [];
        this.rawError = null;
        this.rawText = prettyJson(where);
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
        this.lastWhere = whereKey(undefined);
    }

    public addRow(): void {
        const field = (this.fields ?? []).find(item => item.operators.length > 0);
        if (!field || this.rows.length >= MAX_CONDITION_ROWS) {
            return;
        }
        const row: QueryRow = {
            key: createRowKey(),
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
        const before = valueInputKind(field, row.operator);
        const after = valueInputKind(field, operator);
        const unavailable = rowUnavailable(field.id, operator, this.fields ?? []);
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
        const value = toConditionValue(field, row.operator, input);
        this.updateRow(key, {
            value: value ?? null,
            filled: value !== undefined,
            untouched: false,
            input
        });
        const kind = valueInputKind(field, row.operator);
        const refused = Array.isArray(input) && input.length > 0 && value === undefined;
        if (kind === "numberList" && refused) {
            this.inputErrors = { ...this.inputErrors, [key]: NUMBERS_ONLY_TEXT };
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

    /** Conditions is refused while the `where` is not representable. */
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
        this.rawText = prettyJson(where);
        this.rawError = null;
        this.mode = "raw";
    }

    /** Every keystroke lands here; once typing pauses, valid text is applied and a parse error shows. */
    public setRawText(text: string): void {
        this.rawText = text;
        this.clearRawTimer();
        this.rawTimer = setTimeout(() => this.validateRaw(), RAW_VALIDATION_DELAY);
    }

    /** Text that parses is applied and reported to `onRawCommit`; invalid text only sets `rawError`. */
    public validateRaw(): void {
        this.rawTimer = null;
        const result = parseRawWhere(this.rawText);
        if (!result.ok) {
            this.rawError = result.error;
            return;
        }
        this.applyParsed(result.where);
        this.options.onRawCommit?.();
    }

    /** Cancels the pending validation. */
    public dispose(): void {
        this.clearRawTimer();
    }

    private clearRawTimer(): void {
        if (this.rawTimer !== null) {
            clearTimeout(this.rawTimer);
            this.rawTimer = null;
        }
    }

    /** Parses the raw text; invalid text shows its error and keeps the old `where`. */
    public commitRaw(): void {
        this.clearRawTimer();
        const result = parseRawWhere(this.rawText);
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
        this.rawWhere = isRecord(where) ? { ...where } : undefined;
        const result = whereToConditions(where, this.fields ?? [], this.options);
        this.edited = false;
        if (!result.representable) {
            this.readLayout = null;
            this.rows = [];
            this.match = "all";
            this.extra = null;
            this.representable = false;
            return;
        }
        this.rows = this.fields ? result.rows : result.rows.map(unmarkRow);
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
        this.lastWhere = whereKey(where);
    }
}
