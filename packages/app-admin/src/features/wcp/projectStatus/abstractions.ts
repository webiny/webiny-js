import { createAbstraction } from "@webiny/feature/admin";
import type { ProjectStatus } from "@webiny/wcp";

export interface IProjectStatusRepository {
    getRefusal(): ProjectStatus | null;
    saveRefusal(status: ProjectStatus): void;
}

export const ProjectStatusRepository = createAbstraction<IProjectStatusRepository>(
    "Wcp/ProjectStatusRepository"
);

export namespace ProjectStatusRepository {
    export type Interface = IProjectStatusRepository;
}
