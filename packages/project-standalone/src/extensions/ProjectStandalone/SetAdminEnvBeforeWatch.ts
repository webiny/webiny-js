import { AdminBeforeWatch } from "@webiny/project/abstractions/index.js";
import { GetProjectService } from "@webiny/project/abstractions/index.js";
import { setAdminApiUrl } from "./SetAdminApiUrl.js";
import { setAdminDeploymentId } from "./SetAdminDeploymentId.js";

class SetAdminEnvBeforeWatchImpl implements AdminBeforeWatch.Interface {
    constructor(private getProjectService: GetProjectService.Interface) {}

    async execute() {
        setAdminApiUrl();
        setAdminDeploymentId(this.getProjectService);
    }
}

export const SetAdminEnvBeforeWatch = AdminBeforeWatch.createImplementation({
    implementation: SetAdminEnvBeforeWatchImpl,
    dependencies: [GetProjectService]
});
