import type { BuildParams } from "@webiny/api-core/features/buildParams/index.js";

export const createTestBuildParams = (params: Record<string, unknown>): BuildParams.Interface => {
    return {
        get: <T>(key: string): T | null => {
            const value: unknown = params[key] ?? null;
            return value as T | null;
        }
    };
};
