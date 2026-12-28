import { BaseError } from "@webiny/feature/api";
import { ProjectStatus } from "@webiny/wcp";
import type { ProjectStatusDto } from "@webiny/wcp";

export class ProjectLoginBlockedError extends BaseError<ProjectStatusDto> {
    override readonly code = ProjectStatus.LOGIN_BLOCKED_CODE;

    constructor(status: ProjectStatus) {
        super({ message: "Logging in to this project has been blocked.", data: status.toDto() });
    }
}
