import { CoreGraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import type { IGraphQLSchemaBuilder } from "@webiny/api-graphql/features/GraphQLSchemaBuilder/abstractions.js";
import { ErrorResponse, Response } from "@webiny/api-graphql/responses.js";
import { WcpContext } from "~/features/wcp/WcpContext/index.js";
import { WcpEnvironmentProvider } from "~/features/wcp/WcpEnvironment/index.js";

class WcpSchemaFactoryImpl implements CoreGraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("api-core/WcpSchemaFactoryImpl");

    async execute(builder: IGraphQLSchemaBuilder): Promise<IGraphQLSchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type WcpProjectPackageFeaturesFeature {
                enabled: Boolean
                options: JSON
            }

            type WcpProjectPackageFeatures {
                seats: WcpProjectPackageFeaturesFeature
                multiTenancy: WcpProjectPackageFeaturesFeature
                advancedPublishingWorkflow: WcpProjectPackageFeaturesFeature
                advancedAccessControlLayer: WcpProjectPackageFeaturesFeature
                auditLogs: WcpProjectPackageFeaturesFeature
                recordLocking: WcpProjectPackageFeaturesFeature
                fileManager: WcpProjectPackageFeaturesFeature
                aiPowerups: WcpProjectPackageFeaturesFeature
                abTesting: WcpProjectPackageFeaturesFeature
                collaboration: WcpProjectPackageFeaturesFeature
                status: WcpProjectPackageFeaturesFeature
            }

            type WcpProjectPackage {
                features: WcpProjectPackageFeatures
            }

            type WcpEnvironment {
                id: ID
            }

            type WcpProjectStatusMessage {
                type: String!
                text: String!
            }

            type WcpProjectStatus {
                message: WcpProjectStatusMessage
            }

            type WcpProject {
                orgId: ID
                projectId: ID
                package: WcpProjectPackage
                    @deprecated(
                        reason: "Use the featureFlags query for paid features, and status for the project status."
                    )
                environment: WcpEnvironment
                status: WcpProjectStatus
            }

            type WcpError {
                code: String
                message: String
                data: JSON
                stack: String
            }

            type WcpProjectResponse {
                data: WcpProject
                error: WcpError
            }

            type WcpQuery {
                getProject: WcpProjectResponse
            }

            type WcpMutation {
                updateProject: WcpProjectResponse
            }

            extend type Query {
                wcp: WcpQuery
            }

            extend type Mutation {
                wcp: WcpMutation
            }
        `);

        builder.addResolver({
            path: "Query.wcp",
            resolver: () => async () => ({})
        });

        builder.addResolver({
            path: "WcpQuery.getProject",
            dependencies: [WcpContext],
            resolver: (wcpContext: WcpContext.Interface) => async () => {
                try {
                    const project = wcpContext.getProjectWithFeatureFlags();

                    if (!project) {
                        throw Error(`Could not get project!`);
                    }

                    return new Response(project);
                } catch (e) {
                    return new ErrorResponse({
                        code: "COULD_NOT_GET_PROJECT",
                        message: e.message,
                        data: null,
                        stack: e.stack
                    });
                }
            }
        });

        builder.addResolver({
            path: "WcpProject.environment",
            dependencies: [WcpEnvironmentProvider],
            resolver: (environmentProvider: WcpEnvironmentProvider.Interface) => async () => {
                const environment = await environmentProvider.get();
                return environment ? environment.toDto() : null;
            }
        });

        builder.addResolver({
            path: "WcpProject.status",
            dependencies: [WcpContext],
            resolver: (wcpContext: WcpContext.Interface) => async () => {
                const status = wcpContext.getProjectStatus();
                return { message: status.message };
            }
        });

        return builder;
    }
}

export const WcpSchemaFactory = CoreGraphQLSchemaFactory.createImplementation({
    implementation: WcpSchemaFactoryImpl,
    dependencies: []
});
