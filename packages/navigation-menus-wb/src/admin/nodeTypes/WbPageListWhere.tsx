import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Label } from "@webiny/admin-ui";
import { ConditionBuilder } from "@webiny/navigation-menus/admin/presentation/ListQuery/ConditionBuilder.js";
import { RawWhereEditor } from "@webiny/navigation-menus/admin/presentation/ListQuery/RawWhereEditor.js";
import type { WbPageListFormPresenter } from "~/admin/presentation/WbPageListForm/abstractions.js";

export interface WbPageListWhereProps {
    presenter: WbPageListFormPresenter.Interface;
    readOnly: boolean;
}

/** The list's conditions, or the raw `where` editor in raw mode. */
export const WbPageListWhere = createReactiveComponent(
    ({ presenter, readOnly }: WbPageListWhereProps) => {
        const { vm } = presenter;
        const { query } = vm;
        if (query.mode === "conditions") {
            return (
                <div data-node-field={"where"} className={"flex flex-col gap-sm"}>
                    <Label text={"Conditions"} description={"Pages matching all of these"} />
                    <ConditionBuilder
                        fields={vm.fields}
                        rows={query.rows}
                        unfinished={query.unfinished}
                        errors={vm.errors.conditions}
                        readOnly={readOnly || vm.loading}
                        onAdd={() => query.addRow()}
                        onRemove={key => {
                            query.removeRow(key);
                            presenter.writeQuery();
                        }}
                        onField={(key, fieldId) => {
                            query.setField(key, fieldId);
                            presenter.writeQuery();
                        }}
                        onOperator={(key, operator) => {
                            query.setOperator(key, operator);
                            presenter.writeQuery();
                        }}
                        onValue={(key, input) => {
                            query.setValue(key, input);
                            presenter.writeQuery();
                        }}
                    />
                </div>
            );
        }
        return (
            <div data-node-field={"where"}>
                <RawWhereEditor
                    text={query.rawText}
                    error={query.rawError}
                    serverErrors={vm.errors.raw}
                    readOnly={readOnly}
                    note={query.rawNote}
                    onChange={text => query.setRawText(text)}
                    onBlur={() => {
                        query.commitRaw();
                        presenter.writeQuery();
                    }}
                />
            </div>
        );
    }
);
