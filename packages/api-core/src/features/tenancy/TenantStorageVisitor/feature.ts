import { createFeature } from "@webiny/feature/api";
import { TenantStorageVisitor } from "./TenantStorageVisitor.js";

export const TenantStorageVisitorFeature = createFeature({
    name: "TenantStorageVisitor",
    register(container) {
        container.register(TenantStorageVisitor).inSingletonScope();
    }
});
