import { createFeature } from "@webiny/feature/api";
import { LogoutUseCase } from "./LogoutUseCase.js";

export const LogoutFeature = createFeature({
    name: "Ctl/Logout",
    register(container) {
        container.register(LogoutUseCase);
    }
});
