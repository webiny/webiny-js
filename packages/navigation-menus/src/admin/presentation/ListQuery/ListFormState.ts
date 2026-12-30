import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { ConditionMatch } from "~/admin/domain/listQuery/QueryRow.js";
import type { ConditionErrors } from "~/admin/domain/listQuery/ConditionErrors.js";
import { KeptRowsReport } from "./KeptRowsReport.js";
import { ListFormData } from "./ListFormData.js";
import type { ListFormInput } from "./ListFormInput.js";
import { ListLimit } from "./ListLimit.js";
import { ListQueryErrorText } from "./ListQueryErrorText.js";
import type { ListQueryMode } from "./ListQueryMode.js";
import { ListQueryState } from "./ListQueryState.js";

export interface ListFormStateOptions {
    // See `ListQueryStateOptions`.
    extractFolder: boolean;
    // See `ListQueryStateOptions`.
    matchFixed: "all" | null;
    // The form's field and folder loads ended, with or without fields.
    loaded: () => boolean;
}

export interface ListFormWhereErrors {
    conditions: ConditionErrors;
    // The error of the query's `extra` (the page list folder).
    extra: string | null;
    // "<path>: <message>" lines for the raw editor.
    raw: string[];
}

// The data, `where` rows and limit of one list form, owned by the bridge's form presenter.
export class ListFormState {
    public readonly query: ListQueryState;
    public data: Record<string, unknown> = {};
    public limitText = "";
    private errors: Record<string, string> = {};
    private onChange: (data: Record<string, unknown>) => void = () => undefined;
    private readonly report: KeptRowsReport;
    // The `limit` passed to `init`, for the "maximum changed" sentence.
    private initLimit: unknown = undefined;

    public constructor(options: ListFormStateOptions) {
        this.query = new ListQueryState({
            extractFolder: options.extractFolder,
            matchFixed: options.matchFixed,
            onRawCommit: () => this.writeQuery()
        });
        this.report = new KeptRowsReport(this.query, options.loaded);
        makeAutoObservable<ListFormState, "errors" | "onChange" | "report" | "initLimit">(this, {
            /*
             * Not actions: the query's own edit ends first, so its kept rows are reported before
             * the write, as when the view edited the query itself.
             */
            setMode: false,
            setMatch: false,
            addRow: false,
            removeRow: false,
            setRowField: false,
            setRowOperator: false,
            setRowValue: false,
            setRawText: false,
            commitRaw: false,
            query: false,
            data: observableRef,
            errors: observableRef,
            onChange: false,
            report: false,
            limitText: true,
            initLimit: false
        });
    }

    // Reads the stored data; `keepRows` follows once the loads started.
    public init(input: ListFormInput): void {
        this.initLimit = input.data.limit;
        this.limitText = ListLimit.toText(input.data.limit);
        this.follow(input);
    }

    public keepRows(input: ListFormInput): void {
        this.report.start(input);
    }

    public update(input: ListFormInput): void {
        this.limitText = ListLimit.followText(this.limitText, input.data.limit);
        this.follow(input);
        this.report.follow(input);
    }

    public setMode(mode: ListQueryMode): void {
        this.query.setMode(mode);
        this.writeQuery();
    }

    public setMatch(match: ConditionMatch): void {
        this.query.setMatch(match);
        this.writeQuery();
    }

    public addRow(): void {
        this.query.addRow();
    }

    public removeRow(key: string): void {
        this.query.removeRow(key);
        this.writeQuery();
    }

    public setRowField(key: string, fieldId: string): void {
        this.query.setField(key, fieldId);
        this.writeQuery();
    }

    public setRowOperator(key: string, operator: string): void {
        this.query.setOperator(key, operator);
        this.writeQuery();
    }

    public setRowValue(key: string, input: unknown): void {
        this.query.setValue(key, input);
        this.writeQuery();
    }

    public setRawText(text: string): void {
        this.query.setRawText(text);
    }

    public commitRaw(): void {
        this.query.commitRaw();
        this.writeQuery();
    }

    public setLimit(text: string): void {
        this.limitText = text;
        const next = ListFormData.withLimitText(this.data, text);
        if (next) {
            this.write(next);
        }
    }

    // Writes the query's `where`; nothing when it is unchanged.
    public writeQuery(): void {
        const where = this.query.written().where;
        const next = ListFormData.withWhere(this.data, where);
        if (next) {
            this.write(next);
        }
    }

    public write(data: Record<string, unknown>): void {
        this.data = data;
        this.onChange(data);
    }

    // The prop errors of the `where`, with the editor's own wording for an unavailable row.
    public whereErrors(fields: QueryField[]): ListFormWhereErrors {
        const mapped = this.query.errorsFor(this.errors);
        return {
            conditions: ListQueryErrorText.conditions(mapped, this.query.rows, fields),
            extra: mapped.extra,
            raw: ListQueryErrorText.rawWhere(this.errors)
        };
    }

    // `maxLimit` is 0 until described.
    public limitError(maxLimit: number): string | null {
        return ListLimit.error({
            limit: this.data.limit,
            maxLimit,
            initLimit: this.initLimit,
            errors: this.errors
        });
    }

    public sortError(): string | null {
        return this.errors["sort.0"] ?? this.errors.sort ?? null;
    }

    public dispose(): void {
        this.query.dispose();
        this.report.stop();
    }

    private follow(input: ListFormInput): void {
        this.data = input.data;
        this.errors = input.errors;
        this.onChange = input.onChange;
        this.query.sync(input.data.where);
    }
}
