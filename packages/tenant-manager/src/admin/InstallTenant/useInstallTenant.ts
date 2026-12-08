import { useState } from "react";
import { useCallback } from "react";
import { useFeature } from "@webiny/app-admin";
import { InstallTenantFeature } from "./feature.js";
import type { InstallTenantUseCase } from "./abstractions.js";

export const useInstallTenant = () => {
    const { useCase } = useFeature(InstallTenantFeature);
    const [loading, setLoading] = useState(false);

    const installTenant = useCallback(
        async (tenantId: string): InstallTenantUseCase.Return => {
            setLoading(true);
            const result = await useCase.execute(tenantId);
            setLoading(false);
            return result;
        },
        [useCase]
    );

    return { installTenant, loading };
};
