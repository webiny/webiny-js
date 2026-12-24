import { createFeature } from "@webiny/feature/admin";
import { ProjectStatusRepository as RepositoryAbstraction } from "./abstractions.js";
import { ProjectStatusRepository } from "./ProjectStatusRepository.js";
import { ProjectStatusGraphQLClient } from "./ProjectStatusGraphQLClient.js";
import { ProjectStatusApiStreamClient } from "./ProjectStatusApiStreamClient.js";

export const ProjectStatusFeature = createFeature({
    name: "Wcp/ProjectStatus",
    register(container) {
        container.register(ProjectStatusRepository).inSingletonScope();
        container.registerDecorator(ProjectStatusGraphQLClient);
        container.registerDecorator(ProjectStatusApiStreamClient);
    },
    resolve(container) {
        return {
            repository: container.resolve(RepositoryAbstraction)
        };
    }
});
