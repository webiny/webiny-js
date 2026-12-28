import crypto from "crypto";
import type { CmsModel } from "~/types/index.js";

interface GenerateCacheKeyParams {
    models: CmsModel[];
    factoryCount: number;
}

const getSavedOn = (input: Date | string): string => {
    if (input instanceof Date) {
        return input.toISOString();
    }
    try {
        const savedOn = new Date(input);
        return savedOn.toISOString();
    } catch {
        return "unknown";
    }
};

const getModelVersion = (model: CmsModel): string => {
    if (model.savedOn) {
        return getSavedOn(model.savedOn);
    }
    // Code-defined models have no savedOn. A definition that differs on each request is never cached.
    return JSON.stringify({ ...model, createdOn: undefined });
};

export const generateCacheKey = async (params: GenerateCacheKeyParams): Promise<string> => {
    const { models, factoryCount } = params;

    // Some schema factories are registered only when the license allows them.
    const keys: string[] = [`factories:${factoryCount}`];
    for (const model of models) {
        keys.push(
            model.modelId,
            model.singularApiName,
            model.pluralApiName,
            getModelVersion(model)
        );
    }
    const key = keys.join("#");

    const hash = crypto.createHash("sha512");
    hash.update(key);
    return hash.digest("hex");
};
