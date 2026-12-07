import { createFeature } from "@webiny/feature/api";
import { ProfileRepository } from "./ProfileRepository.js";
import { ProfileSelector } from "./ProfileSelector.js";

export const ProfilesFeature = createFeature({
    name: "Ctl/Profiles",
    register(container) {
        container.register(ProfileRepository).inSingletonScope();
        container.register(ProfileSelector).inSingletonScope();
    }
});
