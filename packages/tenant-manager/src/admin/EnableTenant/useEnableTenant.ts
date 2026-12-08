import { useState } from "react";
import { useCallback } from "react";
import { useFeature } from "@webiny/app-admin";
import { EnableTenantFeature } from "./feature.js";
import type { EnableTenantUseCase } from "./abstractions.js";

export const useEnableTenant = () => {
    const { useCase } = useFeature(EnableTenantFeature);
    const [loading, setLoading] = useState(false);

    const enableTenant = useCallback(
        async (tenantId: string): EnableTenantUseCase.Return => {
            setLoading(true);
            const result = await useCase.execute(tenantId);
            setLoading(false);
            return result;
        },
        [useCase]
    );

    return { enableTenant, loading };
};
