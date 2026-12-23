import { BaseError } from "@webiny/feature/api";
import { ProjectStatus } from "@webiny/wcp";
import type { ProjectStatusDto } from "@webiny/wcp";

export class ProjectShutDownError extends BaseError<ProjectStatusDto> {
    override readonly code = ProjectStatus.SHUT_DOWN_CODE;

    constructor(status: ProjectStatus) {
        super({ message: "This project has been shut down.", data: status.toDto() });
    }
}
