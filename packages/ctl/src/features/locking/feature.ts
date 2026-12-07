import { createFeature } from "@webiny/feature/api";
import { ProfileLock } from "./ProfileLock.js";

export const LockingFeature = createFeature({
    name: "Ctl/Locking",
    register(container) {
        container.register(ProfileLock).inSingletonScope();
    }
});
