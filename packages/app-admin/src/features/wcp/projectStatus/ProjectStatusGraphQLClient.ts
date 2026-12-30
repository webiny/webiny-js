import { ProjectStatus } from "@webiny/wcp";
import { GraphQLClient } from "@webiny/app/features/graphqlClient/index.js";
import { ProjectStatusRepository } from "./abstractions.js";

class ProjectStatusGraphQLClientImpl implements GraphQLClient.Interface {
    constructor(
        private repository: ProjectStatusRepository.Interface,
        private decoratee: GraphQLClient.Interface
    ) {}

    async execute<TResult = any, TVariables = any>(
        params: GraphQLClient.Request<TVariables>
    ): Promise<TResult> {
        try {
            return await this.decoratee.execute<TResult, TVariables>(params);
        } catch (error) {
            const status = ProjectStatus.fromError(error);
            if (status) {
                this.repository.saveRefusal(status);
            }
            throw error;
        }
    }
}

export const ProjectStatusGraphQLClient = GraphQLClient.createDecorator({
    decorator: ProjectStatusGraphQLClientImpl,
    dependencies: [ProjectStatusRepository]
});
