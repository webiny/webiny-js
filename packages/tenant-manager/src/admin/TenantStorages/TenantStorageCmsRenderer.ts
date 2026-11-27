import { CmsFieldRenderer } from "@webiny/app-headless-cms/presentation/fieldRenderers/abstractions.js";
import type { CmsModelField } from "@webiny/app-headless-cms/types.js";
import { TENANT_MODEL_ID, TENANT_STORAGE_RENDERER } from "~/shared/constants.js";

/** The form renderer of the storage picker (`AdminConfig.Form.FieldRenderer`). */
export const TENANT_STORAGE_FORM_RENDERER = "tenantStoragePicker";

/** Maps the Tenant model's `extensions.storage` renderer to the storage picker. */
class TenantStorageCmsRendererImpl implements CmsFieldRenderer.Interface {
    rendererName = TENANT_STORAGE_RENDERER;
    formRenderer = TENANT_STORAGE_FORM_RENDERER;
    name = "Tenant Storage";
    description = "Picks the storage a new tenant is created on.";

    canUse({ field, model }: { field: CmsModelField; model: { modelId: string } }) {
        return model.modelId === TENANT_MODEL_ID && field.type === "text" && !field.list;
    }
}

export const TenantStorageCmsRenderer = CmsFieldRenderer.createImplementation({
    implementation: TenantStorageCmsRendererImpl,
    dependencies: []
});
