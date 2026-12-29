import { createFeature } from "@webiny/feature/api";
import { CatchUpProgressRepository } from "./CatchUpProgressRepository.js";
import { ForgetCatchUpOnTenantDeleteHandler } from "./ForgetCatchUpOnTenantDeleteHandler.js";
import { TenantCatchUpRounds } from "./TenantCatchUpRounds.js";

export const TenantCatchUpRoundsFeature = createFeature({
    name: "TenantCatchUpRounds",
    register(container) {
        container.register(CatchUpProgressRepository).inSingletonScope();
        container.register(TenantCatchUpRounds);
        container.register(ForgetCatchUpOnTenantDeleteHandler);
    }
});
