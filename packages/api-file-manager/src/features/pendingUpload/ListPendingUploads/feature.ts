import { createFeature } from "@webiny/feature/api";
import { ListPendingUploadsRepository } from "./ListPendingUploadsRepository.js";

export const ListPendingUploadsFeature = createFeature({
    name: "FileManager/ListPendingUploads",
    register(container) {
        container.register(ListPendingUploadsRepository).inSingletonScope();
    }
});
