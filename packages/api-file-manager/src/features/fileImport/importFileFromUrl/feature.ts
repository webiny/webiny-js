import { createFeature } from "@webiny/feature/api";
import { ImportFileFromUrlUseCase } from "./ImportFileFromUrlUseCase.js";

export const ImportFileFromUrlFeature = createFeature({
    name: "FileManager/ImportFileFromUrl",
    register(container) {
        container.register(ImportFileFromUrlUseCase);
    }
});
