import { createFeature } from "@webiny/feature/admin";
import { PreviewDomainRepository as RepositoryAbstraction } from "./abstractions.js";
import { PreviewDomainRepository } from "./PreviewDomainRepository.js";

export const PreviewDomainFeature = createFeature({
    name: "FrontendSettings/PreviewDomain",
    register(container) {
        container.register(PreviewDomainRepository).inSingletonScope();
    },
    resolve(container) {
        return {
            repository: container.resolve(RepositoryAbstraction)
        };
    }
});
