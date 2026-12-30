import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { ConditionErrors } from "~/admin/domain/listQuery/ConditionErrors.js";
import { ConditionBuilder } from "./ConditionBuilder.js";
import type { ListFormState } from "./ListFormState.js";
import { RawWhereEditor } from "./RawWhereEditor.js";

export interface ListWhereErrors {
    conditions: ConditionErrors;
    raw: string[];
}

export interface ListWhereProps {
    form: ListFormState;
    fields: QueryField[];
    errors: ListWhereErrors;
    // The fields are still loading: the conditions are off.
    loading: boolean;
    readOnly: boolean;
    note?: string;
}

// The list's conditions, or the raw `where` editor in raw mode.
export const ListWhere = createReactiveComponent(
    ({ form, fields, errors, loading, readOnly, note }: ListWhereProps) => {
        const { query } = form;
        if (query.mode === "conditions") {
            return (
                <ConditionBuilder
                    fields={fields}
                    rows={query.rows}
                    unfinished={query.unfinished}
                    errors={errors.conditions}
                    readOnly={readOnly || loading}
                    note={note}
                    onAdd={() => form.addRow()}
                    onRemove={key => form.removeRow(key)}
                    onField={(key, fieldId) => form.setRowField(key, fieldId)}
                    onOperator={(key, operator) => form.setRowOperator(key, operator)}
                    onValue={(key, input) => form.setRowValue(key, input)}
                />
            );
        }
        return (
            <RawWhereEditor
                text={query.rawText}
                error={query.rawError}
                serverErrors={errors.raw}
                readOnly={readOnly}
                note={query.rawNote}
                onChange={text => form.setRawText(text)}
                onBlur={() => form.commitRaw()}
            />
        );
    }
);
