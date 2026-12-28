import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { GetMenuBuildStatusUseCase } from "~/api/features/GetMenuBuildStatus/abstractions.js";
import { GetCodeChangesUseCase } from "~/api/features/GetCodeChanges/abstractions.js";
import { RebuildMenuUseCase } from "~/api/features/RebuildMenu/abstractions.js";
import { StopMenuBuildUseCase } from "~/api/features/StopMenuBuild/abstractions.js";
import { RebuildAllMenusUseCase } from "~/api/features/RebuildAllMenus/abstractions.js";

interface IMenuIdArgs {
    menuId: string;
}

class NavigationBuildSchema_ implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("navigationMenus/NavigationBuildSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type NavigationMenuBuildError {
                message: String!
                at: String!
            }

            type NavigationMenuBuildLanguageStatus {
                menuId: ID!
                language: String
                builtAt: String
                error: NavigationMenuBuildError
            }

            type NavigationMenuCodeChange {
                part: String!
                names: [String!]!
            }

            type NavigationMenuBuildStatus {
                building: Boolean!
                outdated: Boolean!
                stopReason: String
                slugConflict: Boolean!
                languages: [NavigationMenuBuildLanguageStatus!]!
                nodeIssues: JSON!
                targetTitles: JSON!
                codeChanges: [NavigationMenuCodeChange!]!
            }

            type NavigationMenuBuildStatusResponse {
                data: NavigationMenuBuildStatus
                error: NavigationMenuError
            }

            type NavigationCodeChanges {
                builtMenus: Int!
                outdatedMenus: Int!
                changes: [NavigationMenuCodeChange!]!
                truncated: Boolean!
            }

            type NavigationCodeChangesResponse {
                data: NavigationCodeChanges
                error: NavigationMenuError
            }

            type NavigationMenuBuildActionResponse {
                data: Boolean
                error: NavigationMenuError
            }

            extend type NavigationMenusQuery {
                getMenuBuildStatus(menuId: ID!): NavigationMenuBuildStatusResponse!
                getCodeChanges: NavigationCodeChangesResponse!
            }

            extend type NavigationMenusMutation {
                rebuildMenu(menuId: ID!): NavigationMenuBuildActionResponse!
                stopMenuBuild(menuId: ID!): NavigationMenuBuildActionResponse!
                rebuildAllMenus: NavigationMenuBuildActionResponse!
            }
        `);

        builder.addResolver<IMenuIdArgs>({
            path: "NavigationMenusQuery.getMenuBuildStatus",
            dependencies: [GetMenuBuildStatusUseCase],
            resolver: (getStatus: GetMenuBuildStatusUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await getStatus.execute({ menuId: args.menuId });
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver({
            path: "NavigationMenusQuery.getCodeChanges",
            dependencies: [GetCodeChangesUseCase],
            resolver: (getCodeChanges: GetCodeChangesUseCase.Interface) => {
                return async () => {
                    const result = await getCodeChanges.execute();
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IMenuIdArgs>({
            path: "NavigationMenusMutation.rebuildMenu",
            dependencies: [RebuildMenuUseCase],
            resolver: (rebuildMenu: RebuildMenuUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await rebuildMenu.execute({ menuId: args.menuId });
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(true);
                };
            }
        });

        builder.addResolver<IMenuIdArgs>({
            path: "NavigationMenusMutation.stopMenuBuild",
            dependencies: [StopMenuBuildUseCase],
            resolver: (stopMenuBuild: StopMenuBuildUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await stopMenuBuild.execute({ menuId: args.menuId });
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(true);
                };
            }
        });

        builder.addResolver({
            path: "NavigationMenusMutation.rebuildAllMenus",
            dependencies: [RebuildAllMenusUseCase],
            resolver: (rebuildAll: RebuildAllMenusUseCase.Interface) => {
                return async () => {
                    const result = await rebuildAll.execute();
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(true);
                };
            }
        });

        return builder;
    }
}

export const NavigationBuildSchema = GraphQLSchemaFactory.createImplementation({
    implementation: NavigationBuildSchema_,
    dependencies: []
});
