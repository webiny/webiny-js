import { createFeature } from "@webiny/feature/api";
import { GetDeviceAuthorizationByUserCodeRepository } from "./GetDeviceAuthorizationByUserCodeRepository.js";
import { GetDeviceAuthorizationByUserCodeUseCase } from "./GetDeviceAuthorizationByUserCodeUseCase.js";

export const GetDeviceAuthorizationByUserCodeFeature = createFeature({
    name: "OAuth/GetDeviceAuthorizationByUserCode",
    register(container) {
        container.register(GetDeviceAuthorizationByUserCodeUseCase);
        container.register(GetDeviceAuthorizationByUserCodeRepository).inSingletonScope();
    }
});
