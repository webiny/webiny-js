import { createFeature } from "@webiny/feature/api";
import { RetryMenuGroupDuplicateUseCase } from "./RetryMenuGroupDuplicateUseCase.js";

export const RetryMenuGroupDuplicateFeature = createFeature({
    name: "NavigationMenus/RetryMenuGroupDuplicate",
    register(container) {
        container.register(RetryMenuGroupDuplicateUseCase);
    }
});
