import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { GetNavigationSettingsUseCase } from "~/api/features/GetNavigationSettings/abstractions.js";
import { UpdateNavigationSettingsUseCase } from "~/api/features/UpdateNavigationSettings/abstractions.js";
import { GetMenuEffectiveSettingsUseCase } from "~/api/features/GetMenuEffectiveSettings/abstractions.js";
import { SettingsFieldRegistry } from "~/api/features/SettingsFieldRegistry/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";

interface IUpdateSettingsArgs {
    input: UpdateNavigationSettingsUseCase.Input;
}

class NavigationSettingsSchema_ implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("navigationMenus/NavigationSettingsSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type NavigationSettings {
                global: JSON!
                languages: JSON!
            }

            type NavigationSettingsState {
                settings: NavigationSettings!
                hash: String!
            }

            type NavigationSettingsWarning {
                level: String!
                language: String
                nodeId: ID
                key: String!
                code: String!
                message: String!
            }

            type NavigationSettingsUpdateResult {
                settings: NavigationSettings!
                hash: String!
                warnings: [NavigationSettingsWarning!]!
            }

            type NavigationSettingsField {
                key: String!
                label: String!
                group: String!
                description: String
            }

            type NavigationEffectiveSetting {
                key: String!
                value: JSON
                source: String!
            }

            type NavigationSettingsLevelValues {
                level: String!
                values: JSON!
            }

            type NavigationMenuEffectiveSettings {
                values: [NavigationEffectiveSetting!]!
                levels: [NavigationSettingsLevelValues!]!
            }

            type NavigationOverridableSetting {
                overrideKey: String!
                settingKey: String!
            }

            input NavigationSettingsUpdateInput {
                hash: String!
                global: JSON
                languages: JSON
            }

            type NavigationSettingsStateResponse {
                data: NavigationSettingsState
                error: NavigationMenuError
            }

            type NavigationSettingsUpdateResultResponse {
                data: NavigationSettingsUpdateResult
                error: NavigationMenuError
            }

            type NavigationSettingsFieldListResponse {
                data: [NavigationSettingsField!]
                error: NavigationMenuError
            }

            type NavigationMenuEffectiveSettingsResponse {
                data: NavigationMenuEffectiveSettings
                error: NavigationMenuError
            }

            extend type NavigationMenusQuery {
                getSettings: NavigationSettingsStateResponse!
                listSettingsFields: NavigationSettingsFieldListResponse!
                getMenuEffectiveSettings(
                    menuId: ID!
                    revision: String
                ): NavigationMenuEffectiveSettingsResponse!
            }

            extend type NavigationMenusMutation {
                updateSettings(
                    input: NavigationSettingsUpdateInput!
                ): NavigationSettingsUpdateResultResponse!
            }
        `);

        builder.addResolver({
            path: "NavigationMenusQuery.getSettings",
            dependencies: [GetNavigationSettingsUseCase],
            resolver: (getSettings: GetNavigationSettingsUseCase.Interface) => {
                return async () => {
                    const result = await getSettings.execute();
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver({
            path: "NavigationMenusQuery.listSettingsFields",
            dependencies: [SettingsFieldRegistry, NavigationMenuPermissions],
            resolver: (
                fields: SettingsFieldRegistry.Interface,
                permissions: NavigationMenuPermissions.Interface
            ) => {
                return async () => {
                    if (
                        !(await permissions.canRead("menu")) &&
                        !(await permissions.canRead("settings"))
                    ) {
                        return new ErrorResponse(new NavigationMenuNotAuthorizedError());
                    }
                    return new Response(
                        fields.list().map(field => ({
                            key: field.key,
                            label: field.label,
                            group: field.group,
                            description: field.description
                        }))
                    );
                };
            }
        });

        builder.addResolver<{ menuId: string; revision?: string }>({
            path: "NavigationMenusQuery.getMenuEffectiveSettings",
            dependencies: [GetMenuEffectiveSettingsUseCase],
            resolver: (getEffective: GetMenuEffectiveSettingsUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await getEffective.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IUpdateSettingsArgs>({
            path: "NavigationMenusMutation.updateSettings",
            dependencies: [UpdateNavigationSettingsUseCase],
            resolver: (updateSettings: UpdateNavigationSettingsUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await updateSettings.execute(args.input);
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

export const NavigationSettingsSchema = GraphQLSchemaFactory.createImplementation({
    implementation: NavigationSettingsSchema_,
    dependencies: []
});
