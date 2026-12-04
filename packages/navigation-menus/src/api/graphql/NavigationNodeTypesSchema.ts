import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError
} from "~/api/domain/errors.js";

interface DescribeNodeTypeArgs {
    type: string;
    input?: Record<string, unknown> | null;
}

interface DescribeNodeTypeResolverParams {
    args: DescribeNodeTypeArgs;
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

            extend type NavigationMenusQuery {
                listNodeTypes: NavigationNodeTypeListResponse!
                describeNodeType(type: String!, input: JSON): NavigationNodeTypeDescriptionResponse!
                listNodeFields: NavigationNodeFieldListResponse!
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
                    return new Response(
                        nodeTypes.list().map(nodeType => ({
                            type: nodeType.type,
                            label: nodeType.label,
                            group: nodeType.group ?? null,
                            languageAware: nodeType.languageAware,
                            expands: nodeType.expands,
                            overridableSettings: nodeType.overridableSettings ?? []
                        }))
                    );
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
                        return new Response(await nodeType.describe(args.input ?? {}));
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

        return builder;
    }
}

export const NavigationNodeTypesSchema = GraphQLSchemaFactory.createImplementation({
    implementation: NavigationNodeTypesSchema_,
    dependencies: []
});
