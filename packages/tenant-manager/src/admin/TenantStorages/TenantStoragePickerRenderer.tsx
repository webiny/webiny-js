import React from "react";
import { useFeature } from "@webiny/app-admin";
import { createFieldRenderer } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { TenantStoragesFeature } from "./feature.js";
import { StoragePicker } from "./StoragePicker.js";

declare module "@webiny/app-admin/features/formModel/abstractions.js" {
    interface IFieldRendererRegistry {
        tenantStoragePicker: { fieldType: "text"; settings: undefined };
    }
}

/** The Tenant form's storage picker. */
export const TenantStoragePickerRenderer = createFieldRenderer<"tenantStoragePicker">(
    ({ field }) => {
        const { pickerPresenter } = useFeature(TenantStoragesFeature);
        return <StoragePicker presenter={pickerPresenter} field={field} />;
    }
);
