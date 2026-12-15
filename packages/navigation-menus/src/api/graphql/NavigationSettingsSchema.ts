import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { GetNavigationSettingsUseCase } from "~/api/features/GetNavigationSettings/abstractions/index.js";
import { UpdateNavigationSettingsUseCase } from "~/api/features/UpdateNavigationSettings/abstractions/index.js";
import { GetMenuEffectiveSettingsUseCase } from "~/api/features/GetMenuEffectiveSettings/abstractions.js";
import { ListSettingsFieldsUseCase } from "~/api/features/ListSettingsFields/abstractions.js";
import { ListSettingPlaceholdersUseCase } from "~/api/features/ListSettingPlaceholders/abstractions.js";
import { PreviewSettingUseCase } from "~/api/features/PreviewSetting/abstractions.js";

interface IUpdateSettingsArgs {
    input: UpdateNavigationSettingsUseCase.Input;
}

interface IMenuEffectiveSettingsArgs {
    menuId: string;
    revision?: string;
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

            type NavigationSettingPlaceholder {
                key: String!
                label: String!
                kind: String!
                uniquePerEntry: Boolean
                warning: NavigationSettingWarning
            }

            type NavigationSettingWarning {
                code: String!
                message: String!
            }

            type NavigationSettingPlaceholderListResponse {
                data: [NavigationSettingPlaceholder!]
                error: NavigationMenuError
            }

            type NavigationSettingPreview {
                url: String
                reason: String
                placeholder: String
                errors: [String!]!
                warnings: [NavigationSettingWarning!]!
            }

            type NavigationSettingPreviewResponse {
                data: NavigationSettingPreview
                error: NavigationMenuError
            }

            type NavigationMenuEffectiveSettingsResponse {
                data: NavigationMenuEffectiveSettings
                error: NavigationMenuError
            }

            extend type NavigationMenusQuery {
                getSettings: NavigationSettingsStateResponse!
                listSettingsFields: NavigationSettingsFieldListResponse!
                listSettingPlaceholders(
                    key: String!
                    context: JSON
                ): NavigationSettingPlaceholderListResponse!
                previewSetting(
                    key: String!
                    value: String!
                    context: JSON
                ): NavigationSettingPreviewResponse!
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
            dependencies: [ListSettingsFieldsUseCase],
            resolver: (listSettingsFields: ListSettingsFieldsUseCase.Interface) => {
                return async () => {
                    const result = await listSettingsFields.execute();
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<ListSettingPlaceholdersUseCase.Input>({
            path: "NavigationMenusQuery.listSettingPlaceholders",
            dependencies: [ListSettingPlaceholdersUseCase],
            resolver: (listSettingPlaceholders: ListSettingPlaceholdersUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await listSettingPlaceholders.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<PreviewSettingUseCase.Input>({
            path: "NavigationMenusQuery.previewSetting",
            dependencies: [PreviewSettingUseCase],
            resolver: (previewSetting: PreviewSettingUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await previewSetting.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IMenuEffectiveSettingsArgs>({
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
