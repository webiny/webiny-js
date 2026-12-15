import { createFeature } from "@webiny/feature/api";
import { GetPreviewCmsEntryRepository } from "./GetPreviewCmsEntryRepository.js";
import { GetPreviewCmsEntryUseCase } from "./GetPreviewCmsEntryUseCase.js";

export const GetPreviewCmsEntryFeature = createFeature({
    name: "NavigationMenusCms/GetPreviewCmsEntry",
    register(container) {
        container.register(GetPreviewCmsEntryRepository);
        container.register(GetPreviewCmsEntryUseCase);
    }
});
