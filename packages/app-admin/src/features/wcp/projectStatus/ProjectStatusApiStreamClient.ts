import { ProjectStatus } from "@webiny/wcp";
import { ApiStreamClient } from "@webiny/app/features/apiStreamClient/index.js";
import { ProjectStatusRepository } from "./abstractions.js";

class ProjectStatusApiStreamClientImpl implements ApiStreamClient.Interface {
    constructor(
        private repository: ProjectStatusRepository.Interface,
        private decoratee: ApiStreamClient.Interface
    ) {}

    async execute(params: ApiStreamClient.Request): Promise<ApiStreamClient.Response> {
        try {
            return await this.decoratee.execute(params);
        } catch (error) {
            const status = ProjectStatus.fromError(error);
            if (status) {
                this.repository.saveRefusal(status);
            }
            throw error;
        }
    }
}

export const ProjectStatusApiStreamClient = ApiStreamClient.createDecorator({
    decorator: ProjectStatusApiStreamClientImpl,
    dependencies: [ProjectStatusRepository]
});
