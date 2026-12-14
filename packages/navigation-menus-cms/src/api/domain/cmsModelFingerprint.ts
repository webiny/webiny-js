import { createHash } from "node:crypto";
import stringify from "fast-json-stable-stringify";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";

interface CmsModelFingerprintField {
    fieldId: string;
    type: string;
    list: boolean;
    settingsType: unknown;
    predefinedValues: unknown;
    unique: boolean;
}

interface CmsModelFingerprintShape {
    name: string;
    titleFieldId: string | null | undefined;
    fields: CmsModelFingerprintField[];
}

/**
 * Per distinct model id: `model:<modelId>` -> a hash of what the node types read from the model
 * (model `name` and `titleFieldId`; per field `fieldId`, `type`, `list`, `settingsType`,
 * `predefinedValues` and `unique`), or `"missing"` when the model is not among `models`.
 */
export const cmsModelFingerprint = (
    models: CmsModel[],
    modelIds: string[]
): Record<string, string> => {
    const modelEntries: [string, CmsModel][] = models.map(model => [model.modelId, model]);
    const modelsById = new Map(modelEntries);
    const parts: Record<string, string> = {};
    const distinctModelIds = new Set(modelIds);
    for (const modelId of distinctModelIds) {
        const model = modelsById.get(modelId);
        if (!model) {
            parts[`model:${modelId}`] = "missing";
            continue;
        }
        const shape: CmsModelFingerprintShape = {
            name: model.name,
            titleFieldId: model.titleFieldId,
            fields: model.fields.map(field => ({
                fieldId: field.fieldId,
                type: field.type,
                list: field.list ?? false,
                settingsType: field.settings?.type,
                predefinedValues: field.predefinedValues,
                unique: (field.validation ?? []).some(item => item.name === "unique")
            }))
        };
        const serialized = stringify(shape);
        parts[`model:${modelId}`] = createHash("sha256")
            .update(serialized)
            .digest("hex")
            .slice(0, 16);
    }
    return parts;
};
