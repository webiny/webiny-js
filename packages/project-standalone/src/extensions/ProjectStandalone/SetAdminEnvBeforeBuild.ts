import { AdminBeforeBuild } from "@webiny/project/abstractions/index.js";
import { GetProjectService } from "@webiny/project/abstractions/index.js";
import { setAdminApiUrl } from "./SetAdminApiUrl.js";
import { setAdminDeploymentId } from "./SetAdminDeploymentId.js";

class SetAdminEnvBeforeBuildImpl implements AdminBeforeBuild.Interface {
    constructor(private getProjectService: GetProjectService.Interface) {}

    async execute() {
        setAdminApiUrl();
        setAdminDeploymentId(this.getProjectService);
    }
}

export const SetAdminEnvBeforeBuild = AdminBeforeBuild.createImplementation({
    implementation: SetAdminEnvBeforeBuildImpl,
    dependencies: [GetProjectService]
});
