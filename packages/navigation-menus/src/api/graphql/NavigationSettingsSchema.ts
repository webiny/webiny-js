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
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { SettingsKey } from "~/api/contracts/index.js";

interface IUpdateSettingsArgs {
    input: UpdateNavigationSettingsUseCase.Input;
}

interface ISettingKeyArgs {
    key: string;
    context?: unknown;
}

interface IPreviewSettingArgs extends ISettingKeyArgs {
    value: string;
}

interface IMenuEffectiveSettingsArgs {
    menuId: string;
    revision?: string;
}

interface ISettingKeyResolverParams<TArgs> {
    args: TArgs;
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
                    const items = fields.list().map(field => ({
                        key: field.key,
                        label: field.label,
                        group: field.group,
                        description: field.description
                    }));
                    return new Response(items);
                };
            }
        });

        builder.addResolver({
            path: "NavigationMenusQuery.listSettingPlaceholders",
            dependencies: [SettingsFieldRegistry, NavigationMenuPermissions],
            resolver: (
                fields: SettingsFieldRegistry.Interface,
                permissions: NavigationMenuPermissions.Interface
            ) => {
                return async ({ args }: ISettingKeyResolverParams<ISettingKeyArgs>) => {
                    if (
                        !(await permissions.canRead("menu")) &&
                        !(await permissions.canRead("settings"))
                    ) {
                        return new ErrorResponse(new NavigationMenuNotAuthorizedError());
                    }
                    const field = SettingsKey.isValid(args.key) ? fields.find(args.key) : undefined;
                    if (!field?.placeholders) {
                        return new ErrorResponse(new NavigationMenuNotFoundError(args.key));
                    }
                    try {
                        const context = NavigationSettingsSchema_.toContext(args.context);
                        const placeholders = await field.placeholders({ key: args.key, context });
                        const items = placeholders.map(placeholder => ({
                            key: placeholder.name,
                            label: placeholder.label,
                            kind: placeholder.kind,
                            uniquePerEntry: placeholder.uniquePerEntry ?? false,
                            warning: placeholder.warning ?? null
                        }));
                        return new Response(items);
                    } catch (error) {
                        return new ErrorResponse(error);
                    }
                };
            }
        });

        builder.addResolver({
            path: "NavigationMenusQuery.previewSetting",
            dependencies: [SettingsFieldRegistry, NavigationMenuPermissions],
            resolver: (
                fields: SettingsFieldRegistry.Interface,
                permissions: NavigationMenuPermissions.Interface
            ) => {
                return async ({ args }: ISettingKeyResolverParams<IPreviewSettingArgs>) => {
                    if (
                        !(await permissions.canRead("menu")) &&
                        !(await permissions.canRead("settings"))
                    ) {
                        return new ErrorResponse(new NavigationMenuNotAuthorizedError());
                    }
                    const field = SettingsKey.isValid(args.key) ? fields.find(args.key) : undefined;
                    if (!field?.preview) {
                        return new ErrorResponse(new NavigationMenuNotFoundError(args.key));
                    }
                    const parsed = field.schema.safeParse(args.value);
                    if (!parsed.success) {
                        return new Response({
                            reason: "invalidTemplate",
                            errors: [parsed.error.issues[0]?.message ?? "Invalid value."],
                            warnings: []
                        });
                    }
                    if (typeof parsed.data !== "string") {
                        return new Response({
                            reason: "invalidTemplate",
                            errors: ["Invalid value."],
                            warnings: []
                        });
                    }
                    try {
                        const context = NavigationSettingsSchema_.toContext(args.context);
                        const preview = await field.preview({
                            key: args.key,
                            value: parsed.data,
                            context
                        });
                        return new Response(preview);
                    } catch (error) {
                        return new ErrorResponse(error);
                    }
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

    private static toContext(context: unknown): Record<string, unknown> {
        if (NavigationSettingsSchema_.isRecord(context)) {
            return context;
        }
        return {};
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}

export const NavigationSettingsSchema = GraphQLSchemaFactory.createImplementation({
    implementation: NavigationSettingsSchema_,
    dependencies: []
});
