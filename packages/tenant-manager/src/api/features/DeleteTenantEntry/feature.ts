import { createFeature } from "@webiny/feature/api";
import DeleteTenantEntryUseCase from "./DeleteTenantEntryUseCase.js";
import DeleteTenantEntryRepository from "./DeleteTenantEntryRepository.js";

export const DeleteTenantEntryFeature = createFeature({
    name: "TenantManagerDeleteTenantEntry",
    register(container) {
        container.register(DeleteTenantEntryUseCase);
        container.register(DeleteTenantEntryRepository).inSingletonScope();
    }
});
