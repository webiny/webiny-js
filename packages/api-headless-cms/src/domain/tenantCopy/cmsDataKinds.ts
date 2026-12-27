import { TenantDataKind } from "@webiny/api-core/domain/tenancy/TenantDataKind.js";

export const CMS_GROUPS = TenantDataKind.create({
    id: "cms/groups",
    label: "content model groups"
});

export const CMS_MODELS = TenantDataKind.create({
    id: "cms/models",
    label: "content models",
    after: [CMS_GROUPS]
});

/* After the models: an entry's search rows are built from its model. */
export const CMS_ENTRIES = TenantDataKind.create({
    id: "cms/entries",
    label: "content entries",
    after: [CMS_MODELS]
});
