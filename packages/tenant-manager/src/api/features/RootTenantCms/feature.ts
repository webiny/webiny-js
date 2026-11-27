import { createFeature } from "@webiny/feature/api";
import RootTenantCms from "./RootTenantCms.js";

export const RootTenantCmsFeature = createFeature({
    name: "TenantManagerRootTenantCms",
    register(container) {
        container.register(RootTenantCms);
    }
});
