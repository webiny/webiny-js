import React, { useEffect } from "react";
import { Select } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { createFieldRenderer } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import type { StoragePickerPresenter } from "./abstractions.js";

export type StoragePickerField = Parameters<
    Parameters<typeof createFieldRenderer<"tenantStoragePicker">>[0]
>[0]["field"];

interface StoragePickerProps {
    presenter: StoragePickerPresenter.Interface;
    field: StoragePickerField;
}

/** The storage picker: the default storage preselected, no retired storage offered. */
export const StoragePicker = createReactiveComponent(({ presenter, field }: StoragePickerProps) => {
    const { vm } = presenter;
    const preselect = presenter.valueToPreselect(field.value, field.disabled);

    useEffect(() => {
        presenter.init();
    }, []);

    useEffect(() => {
        if (preselect) {
            field.onChange(preselect);
        }
    }, [preselect]);

    return (
        <Select
            label={field.label}
            description={field.description}
            note={vm.error ?? field.note}
            value={presenter.selectedValue(field.value)}
            onChange={next => {
                field.onChange(next);
                field.onBlur();
            }}
            // There's always a storage: nothing to reset to.
            displayResetAction={false}
            disabled={field.disabled || vm.loading}
            validation={field.validation}
            options={presenter.optionsFor(field.value)}
        />
    );
});
