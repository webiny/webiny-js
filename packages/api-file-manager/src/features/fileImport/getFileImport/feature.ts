import { createFeature } from "@webiny/feature/api";
import { GetFileImportUseCase } from "./GetFileImportUseCase.js";

export const GetFileImportFeature = createFeature({
    name: "FileManager/GetFileImport",
    register(container) {
        container.register(GetFileImportUseCase);
    }
});
