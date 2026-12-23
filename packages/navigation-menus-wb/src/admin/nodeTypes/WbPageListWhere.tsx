import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Label } from "@webiny/admin-ui";
import { ListWhere } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListWhere.js";
import type { WbPageListFormPresenter } from "~/admin/presentation/WbPageListForm/abstractions.js";

export interface WbPageListWhereProps {
    presenter: WbPageListFormPresenter.Interface;
    readOnly: boolean;
}

// The labelled list filter of the page list.
export const WbPageListWhere = createReactiveComponent(
    ({ presenter, readOnly }: WbPageListWhereProps) => {
        const { vm, form } = presenter;
        const conditions = form.query.mode === "conditions";
        let label: React.ReactNode = null;
        if (conditions) {
            label = <Label text={"Conditions"} description={"Pages matching all of these"} />;
        }
        return (
            <div
                data-node-field={"where"}
                className={conditions ? "flex flex-col gap-sm" : undefined}
            >
                {label}
                <ListWhere
                    form={form}
                    fields={vm.fields}
                    errors={vm.errors}
                    loading={vm.loading}
                    readOnly={readOnly}
                />
            </div>
        );
    }
);
