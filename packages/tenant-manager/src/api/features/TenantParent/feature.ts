import { createFeature } from "@webiny/feature/api";
import SetTenantParentOnEntryBeforeCreateHandler from "./SetTenantParentOnEntryBeforeCreateHandler.js";
import KeepTenantParentOnEntryBeforeUpdateHandler from "./KeepTenantParentOnEntryBeforeUpdateHandler.js";

export const TenantParentFeature = createFeature({
    name: "TenantManagerTenantParent",
    register(container) {
        container.register(SetTenantParentOnEntryBeforeCreateHandler);
        container.register(KeepTenantParentOnEntryBeforeUpdateHandler);
    }
});
