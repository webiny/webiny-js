import { createFeature } from "@webiny/feature/api";
import { BrowserLoginFlow } from "./BrowserLoginFlow.js";
import { DeviceLoginFlow } from "./DeviceLoginFlow.js";
import { LoginUseCase } from "./LoginUseCase.js";

export const LoginFeature = createFeature({
    name: "Ctl/Login",
    register(container) {
        container.register(BrowserLoginFlow).inSingletonScope();
        container.register(DeviceLoginFlow).inSingletonScope();
        container.register(LoginUseCase);
    }
});
