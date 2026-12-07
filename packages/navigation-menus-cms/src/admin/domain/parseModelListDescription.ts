import type { ModelOption } from "./ModelOption.js";

export interface ModelListDescription {
    models: ModelOption[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const parseModel = (value: unknown): ModelOption | null => {
    if (!isRecord(value)) {
        return null;
    }
    const { modelId, name } = value;
    if (typeof modelId !== "string" || modelId === "" || typeof name !== "string") {
        return null;
    }
    return { modelId, name };
};

/**
 * Parses the `describeNodeType("cmsModel")` answer. A wrong shape fails closed: no models, and a
 * model that does not parse is left out.
 */
export const parseModelListDescription = (data: unknown): ModelListDescription => {
    if (!isRecord(data) || !Array.isArray(data.models)) {
        return { models: [] };
    }
    const models: ModelOption[] = [];
    for (const item of data.models) {
        const model = parseModel(item);
        if (model) {
            models.push(model);
        }
    }
    return { models };
};
