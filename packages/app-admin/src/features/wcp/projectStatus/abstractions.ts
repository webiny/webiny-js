import { createAbstraction } from "@webiny/feature/admin";
import type { ProjectStatus } from "@webiny/wcp";

// The status the API refused a request with. The GraphQL and stream clients save it.
export interface IProjectStatusRepository {
    // `null` while the API has refused no request.
    getRefusal(): ProjectStatus | null;
    saveRefusal(status: ProjectStatus): void;
}

export const ProjectStatusRepository = createAbstraction<IProjectStatusRepository>(
    "Wcp/ProjectStatusRepository"
);

export namespace ProjectStatusRepository {
    export type Interface = IProjectStatusRepository;
}
