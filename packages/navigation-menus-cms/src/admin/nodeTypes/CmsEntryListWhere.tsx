import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { ConditionBuilder } from "@webiny/navigation-menus/admin/presentation/ListQuery/ConditionBuilder.js";
import { RawWhereEditor } from "@webiny/navigation-menus/admin/presentation/ListQuery/RawWhereEditor.js";
import type { CmsEntryListFormPresenter } from "~/admin/presentation/CmsEntryListForm/abstractions.js";

const CONDITIONS_NOTE = "Only fields the API can filter by are listed.";

export interface CmsEntryListWhereProps {
    presenter: CmsEntryListFormPresenter.Interface;
    readOnly: boolean;
}

/** The list's conditions, or the raw `where` editor in raw mode. */
export const CmsEntryListWhere = createReactiveComponent(
    ({ presenter, readOnly }: CmsEntryListWhereProps) => {
        const { vm } = presenter;
        const { query } = vm;
        if (query.mode === "conditions") {
            return (
                <ConditionBuilder
                    fields={vm.fields}
                    rows={query.rows}
                    unfinished={query.unfinished}
                    errors={vm.errors.conditions}
                    readOnly={readOnly || vm.loading}
                    note={CONDITIONS_NOTE}
                    onAdd={() => presenter.addRow()}
                    onRemove={key => presenter.removeRow(key)}
                    onField={(key, fieldId) => presenter.setRowField(key, fieldId)}
                    onOperator={(key, operator) => presenter.setRowOperator(key, operator)}
                    onValue={(key, input) => presenter.setRowValue(key, input)}
                />
            );
        }
        return (
            <RawWhereEditor
                text={query.rawText}
                error={query.rawError}
                serverErrors={vm.errors.raw}
                readOnly={readOnly}
                note={query.rawNote}
                onChange={text => presenter.setRawText(text)}
                onBlur={() => presenter.commitRaw()}
            />
        );
    }
);
