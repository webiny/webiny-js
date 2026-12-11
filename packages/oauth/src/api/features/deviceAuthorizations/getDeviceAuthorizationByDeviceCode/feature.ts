import { createFeature } from "@webiny/feature/api";
import { GetDeviceAuthorizationByDeviceCodeRepository } from "./GetDeviceAuthorizationByDeviceCodeRepository.js";
import { GetDeviceAuthorizationByDeviceCodeUseCase } from "./GetDeviceAuthorizationByDeviceCodeUseCase.js";

export const GetDeviceAuthorizationByDeviceCodeFeature = createFeature({
    name: "OAuth/GetDeviceAuthorizationByDeviceCode",
    register(container) {
        container.register(GetDeviceAuthorizationByDeviceCodeUseCase);
        container.register(GetDeviceAuthorizationByDeviceCodeRepository).inSingletonScope();
    }
});
