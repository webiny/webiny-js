import React from "react";
import { useFeatureFlags } from "@webiny/app-admin";
import { PER_TENANT_STORAGE_FLAG } from "~/shared/constants.js";

/** Renders its children only with `perTenantStorage` on. */
export const WithPerTenantStorage = ({ children }: { children: React.ReactNode }) => {
    const featureFlags = useFeatureFlags();
    if (!featureFlags.isEnabled(PER_TENANT_STORAGE_FLAG)) {
        return null;
    }
    return <>{children}</>;
};
