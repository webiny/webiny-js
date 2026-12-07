import { createFeature } from "@webiny/feature/api";
import { ListProfilesUseCase } from "./ListProfilesUseCase.js";
import { UseProfileUseCase } from "./UseProfileUseCase.js";
import { RemoveProfileUseCase } from "./RemoveProfileUseCase.js";

export const ManageProfilesFeature = createFeature({
    name: "Ctl/ManageProfiles",
    register(container) {
        container.register(ListProfilesUseCase);
        container.register(UseProfileUseCase);
        container.register(RemoveProfileUseCase);
    }
});
