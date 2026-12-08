import type { Context } from "@webiny/api/types.js";
import { FileNormalizer } from "@webiny/api-file-manager/features/upload/utils/FileNormalizer.js";
import { createModifierFromPlugins } from "@webiny/api-file-manager/features/upload/utils/FileUploadModifier.js";
import { FileUploadModifier } from "@webiny/api-file-manager/features/upload/utils/FileUploadModifier.js";

export const createFileNormalizerFromContext = (context: Context) => {
    // Modifiers are registered as DI instances (FileUploadModifier) — was
    // context.plugins.byType(FileUploadModifierPlugin.type).
    const modifierPlugins = context.container.resolveAll(FileUploadModifier);

    return new FileNormalizer(createModifierFromPlugins(modifierPlugins));
};
