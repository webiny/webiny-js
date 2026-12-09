import { createFeature } from "@webiny/feature/api";
import { ListMenuSummariesUseCase } from "./ListMenuSummariesUseCase.js";

export const ListMenuSummariesFeature = createFeature({
    name: "NavigationMenus/ListMenuSummaries",
    register(container) {
        container.register(ListMenuSummariesUseCase);
    }
});
