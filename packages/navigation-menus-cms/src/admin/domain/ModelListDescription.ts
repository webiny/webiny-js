import type { ModelOption } from "./ModelOption.js";

export class ModelListDescription {
    private constructor(readonly models: ModelOption[]) {}

    // Fails closed: a wrong shape gives no models.
    static parse(data: unknown): ModelListDescription {
        if (!ModelListDescription.isRecord(data) || !Array.isArray(data.models)) {
            return new ModelListDescription([]);
        }
        const models: ModelOption[] = [];
        for (const item of data.models) {
            const model = ModelListDescription.parseModel(item);
            if (model) {
                models.push(model);
            }
        }
        return new ModelListDescription(models);
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }

    private static parseModel(value: unknown): ModelOption | null {
        if (!ModelListDescription.isRecord(value)) {
            return null;
        }
        const { modelId, name } = value;
        if (typeof modelId !== "string" || modelId === "" || typeof name !== "string") {
            return null;
        }
        return { modelId, name };
    }
}
