import React, { useEffect } from "react";
import { observer } from "mobx-react-lite";
import { Select } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app-admin";
import { createFieldRenderer } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { TenantStoragesFeature } from "./feature.js";

declare module "@webiny/app-admin/features/formModel/abstractions.js" {
    interface IFieldRendererRegistry {
        tenantStoragePicker: { fieldType: "text"; settings: undefined };
    }
}

type PickerField = Parameters<
    Parameters<typeof createFieldRenderer<"tenantStoragePicker">>[0]
>[0]["field"];

const StoragePicker = observer(({ field }: { field: PickerField }) => {
    const { pickerPresenter } = useFeature(TenantStoragesFeature);
    const { vm } = pickerPresenter;
    const value = typeof field.value === "string" && field.value ? field.value : null;

    useEffect(() => {
        pickerPresenter.init();
    }, []);

    // A new tenant starts on the default storage.
    useEffect(() => {
        if (!value && !field.disabled && vm.defaultValue) {
            field.onChange(vm.defaultValue);
        }
    }, [value, field.disabled, vm.defaultValue]);

    const options = vm.options.map(option => ({ label: option.label, value: option.value }));
    // An installed tenant may be on a storage that's no longer offered (retired).
    if (value && !options.some(option => option.value === value)) {
        options.push({ label: pickerPresenter.labelOf(value), value });
    }

    return (
        <Select
            label={field.label}
            description={field.description}
            note={vm.error ?? field.note}
            value={value ?? vm.defaultValue ?? ""}
            onChange={next => {
                field.onChange(next);
                field.onBlur();
            }}
            // There's always a storage: nothing to reset to.
            displayResetAction={false}
            disabled={field.disabled || vm.loading}
            validation={field.validation}
            options={options}
        />
    );
});

/** The Tenant form's storage picker: the default storage preselected, no retired storage offered. */
export const TenantStoragePickerRenderer = createFieldRenderer<"tenantStoragePicker">(
    ({ field }) => {
        return <StoragePicker field={field} />;
    }
);
