import { createFeature } from "@webiny/feature/admin";
import { PreviewSettingUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { PreviewSettingUseCase } from "./PreviewSettingUseCase.js";
import { PreviewSettingRepository } from "./PreviewSettingRepository.js";
import { PreviewSettingGateway } from "./PreviewSettingGateway.js";

export const PreviewSettingFeature = createFeature({
    name: "NavigationMenus/PreviewSetting",
    register(container) {
        container.register(PreviewSettingUseCase);
        container.register(PreviewSettingRepository).inSingletonScope();
        container.register(PreviewSettingGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
