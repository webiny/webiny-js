import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { PreviewListNodesUseCase } from "~/api/features/PreviewListNodes/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";

interface DescribeNodeTypeArgs {
    type: string;
    input?: Record<string, unknown> | null;
}

interface DescribeNodeTypeResolverParams {
    args: DescribeNodeTypeArgs;
}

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
            dependencies: [NodeTypeRegistry, NavigationMenuPermissions],
            resolver: (
                nodeTypes: NodeTypeRegistry.Interface,
                permissions: NavigationMenuPermissions.Interface
            ) => {
                return async () => {
                    if (!(await permissions.canRead("menu"))) {
                        return new ErrorResponse(new NavigationMenuNotAuthorizedError());
                    }
                    const items = nodeTypes.list().map(nodeType => ({
                        type: nodeType.type,
                        label: nodeType.label,
                        group: nodeType.group ?? null,
                        languageAware: nodeType.languageAware,
                        expands: nodeType.expands,
                        overridableSettings: nodeType.overridableSettings ?? []
                    }));
                    return new Response(items);
                };
            }
        });

        builder.addResolver({
            path: "NavigationMenusQuery.describeNodeType",
            dependencies: [NodeTypeRegistry, NavigationMenuPermissions],
            resolver: (
                nodeTypes: NodeTypeRegistry.Interface,
                permissions: NavigationMenuPermissions.Interface
            ) => {
                return async ({ args }: DescribeNodeTypeResolverParams) => {
                    if (
                        !(await permissions.canRead("menu")) &&
                        !(await permissions.canRead("settings"))
                    ) {
                        return new ErrorResponse(new NavigationMenuNotAuthorizedError());
                    }
                    const nodeType = nodeTypes.get(args.type);
                    if (!nodeType?.describe) {
                        return new ErrorResponse(new NavigationMenuNotFoundError(args.type));
                    }
                    try {
                        const description = await nodeType.describe(args.input ?? {});
                        return new Response(description);
                    } catch (error) {
                        return new ErrorResponse(error);
                    }
                };
            }
        });

        builder.addResolver({
            path: "NavigationMenusQuery.listNodeFields",
            dependencies: [NodeFieldRegistry, NavigationMenuPermissions],
            resolver: (
                nodeFields: NodeFieldRegistry.Interface,
                permissions: NavigationMenuPermissions.Interface
            ) => {
                return async () => {
                    if (!(await permissions.canRead("menu"))) {
                        return new ErrorResponse(new NavigationMenuNotAuthorizedError());
                    }
                    return new Response({
                        fields: nodeFields.list(),
                        layout: nodeFields.layout()
                    });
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
