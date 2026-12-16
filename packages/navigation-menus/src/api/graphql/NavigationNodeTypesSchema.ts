import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { ListNodeTypesUseCase } from "~/api/features/ListNodeTypes/abstractions.js";
import { DescribeNodeTypeUseCase } from "~/api/features/DescribeNodeType/abstractions.js";
import { ListNodeFieldsUseCase } from "~/api/features/ListNodeFields/abstractions.js";
import { PreviewListNodesUseCase } from "~/api/features/PreviewListNodes/abstractions.js";

interface PreviewListNodesArgs {
    input: PreviewListNodesUseCase.Input;
}

class NavigationNodeTypesSchema_ implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("navigationMenus/NavigationNodeTypesSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type NavigationNodeTypeInfo {
                type: String!
                label: String!
                group: String
                languageAware: Boolean!
                expands: Boolean!
                overridableSettings: [NavigationOverridableSetting!]!
            }

            type NavigationNodeFields {
                fields: JSON!
                layout: [[String!]!]!
            }

            type NavigationNodeTypeListResponse {
                data: [NavigationNodeTypeInfo!]
                error: NavigationMenuError
            }

            type NavigationNodeFieldListResponse {
                data: NavigationNodeFields
                error: NavigationMenuError
            }

            type NavigationNodeTypeDescriptionResponse {
                data: JSON
                error: NavigationMenuError
            }

            input NavigationListNodesPreviewInput {
                menuId: ID
                language: String
                nodes: [JSON!]!
            }

            type NavigationListPreviewNode {
                key: String!
                title: String!
                url: String
                path: String
                reason: String
            }

            type NavigationNodeQueryError {
                code: String!
                field: String!
                area: String
                message: String!
            }

            type NavigationMenuValidationIssue {
                path: String!
                nodeId: String
                code: String!
                message: String!
            }

            type NavigationListNodePreview {
                nodeId: String!
                nodes: [NavigationListPreviewNode!]!
                totalCount: Int
                queryError: NavigationNodeQueryError
                issues: [NavigationMenuValidationIssue!]!
            }

            type NavigationListNodePreviewResponse {
                data: [NavigationListNodePreview!]
                error: NavigationMenuError
            }

            extend type NavigationMenusQuery {
                listNodeTypes: NavigationNodeTypeListResponse!
                describeNodeType(type: String!, input: JSON): NavigationNodeTypeDescriptionResponse!
                listNodeFields: NavigationNodeFieldListResponse!
                previewListNodes(
                    input: NavigationListNodesPreviewInput!
                ): NavigationListNodePreviewResponse!
            }
        `);

        builder.addResolver({
            path: "NavigationMenusQuery.listNodeTypes",
            dependencies: [ListNodeTypesUseCase],
            resolver: (listNodeTypes: ListNodeTypesUseCase.Interface) => {
                return async () => {
                    const result = await listNodeTypes.execute();
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<DescribeNodeTypeUseCase.Input>({
            path: "NavigationMenusQuery.describeNodeType",
            dependencies: [DescribeNodeTypeUseCase],
            resolver: (describeNodeType: DescribeNodeTypeUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await describeNodeType.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver({
            path: "NavigationMenusQuery.listNodeFields",
            dependencies: [ListNodeFieldsUseCase],
            resolver: (listNodeFields: ListNodeFieldsUseCase.Interface) => {
                return async () => {
                    const result = await listNodeFields.execute();
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<PreviewListNodesArgs>({
            path: "NavigationMenusQuery.previewListNodes",
            dependencies: [PreviewListNodesUseCase],
            resolver: (previewListNodes: PreviewListNodesUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await previewListNodes.execute(args.input);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        return builder;
    }
}

export const NavigationNodeTypesSchema = GraphQLSchemaFactory.createImplementation({
    implementation: NavigationNodeTypesSchema_,
    dependencies: []
});
