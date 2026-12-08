import React, { useMemo } from "react";
import { useEffect } from "react";
import { DiContainerProvider } from "@webiny/app";
import { useFeature } from "@webiny/app";
import { TenancyFeature } from "~/features/tenancy/feature.js";

interface TenancyProviderProps {
    children: React.ReactNode;
}

export const TenancyProvider = (props: TenancyProviderProps) => {
    const { service, createTenantContainer } = useFeature(TenancyFeature);

    const tenantId = useMemo(() => {
        return new URLSearchParams(window.location.search).get("tenantId");
    }, []);

    useEffect(() => {
        if (tenantId) {
            service.setTenant(tenantId);
        }
    }, [tenantId]);

    // A tenant change reloads the admin: on the page the caller asked for, or on the home page.
    useEffect(() => {
        return service.onTenantChange((_tenantId, options) => {
            window.location.replace(options.redirectTo ?? window.location.origin);
        });
    }, [service]);

    const tenantContainer = useMemo(() => {
        return createTenantContainer();
    }, [service.getCurrentTenant()]);

    return <DiContainerProvider container={tenantContainer}>{props.children}</DiContainerProvider>;
};
