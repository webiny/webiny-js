import { createFeature } from "@webiny/feature/admin";
import { UploadUserFileUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UploadUserFileUseCase } from "./UploadUserFileUseCase.js";
import { UploadUserFileRepository } from "./UploadUserFileRepository.js";
import { UploadUserFileGateway } from "./UploadUserFileGateway.js";

export const UploadUserFileFeature = createFeature({
    name: "UploadUserFile",
    register(container) {
        container.register(UploadUserFileUseCase);
        container.register(UploadUserFileRepository).inSingletonScope();
        container.register(UploadUserFileGateway).inSingletonScope();
    },
    resolve(container) {
        return { useCase: container.resolve(UseCaseAbstraction) };
    }
});
