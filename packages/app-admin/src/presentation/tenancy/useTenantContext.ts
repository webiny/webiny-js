import { useState, useEffect } from "react";
import { autorun } from "mobx";
import { useFeature } from "@webiny/app";
import { TenancyFeature } from "~/features/tenancy/feature.js";
import type { TenantContext } from "~/features/tenancy/abstractions.js";

export function useTenantContext() {
    const { service } = useFeature(TenancyFeature);

    const [tenant, setTenant] = useState(() => service.getCurrentTenant());

    useEffect(() => {
        return autorun(() => {
            setTenant(service.getCurrentTenant());
        });
    }, [service]);

    return {
        tenant,
        setTenant: (id: string | null, options?: TenantContext.SetTenantOptions) => {
            service.setTenant(id, options);
        },
        onTenantChange: (callback: TenantContext.ChangeCallback) => {
            service.onTenantChange(callback);
        }
    };
}
