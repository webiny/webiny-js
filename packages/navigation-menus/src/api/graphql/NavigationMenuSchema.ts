import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { ListResponse } from "@webiny/api-graphql";
import { ListErrorResponse } from "@webiny/api-graphql";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { PreviewMenuCopyUseCase } from "~/api/features/PreviewMenuCopy/abstractions.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import type { GetMenuInput } from "~/api/features/GetMenu/abstractions/index.js";
import { ListMenusUseCase } from "~/api/features/ListMenus/abstractions/index.js";
import type { ListMenusInput } from "~/api/features/ListMenus/abstractions/index.js";
import { ListMenuSummariesUseCase } from "~/api/features/ListMenuSummaries/abstractions.js";
import { ListMenuRevisionsUseCase } from "~/api/features/ListMenuRevisions/abstractions/index.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { PublishMenuUseCase } from "~/api/features/PublishMenu/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/api/features/UnpublishMenu/abstractions/index.js";
import { DeleteMenuUseCase } from "~/api/features/DeleteMenu/abstractions/index.js";
import { DeleteMenuRevisionUseCase } from "~/api/features/DeleteMenuRevision/abstractions/index.js";
import { ChangeMenuSyncModeUseCase } from "~/api/features/ChangeMenuSyncMode/abstractions.js";
import type { ChangeMenuSyncModeInput } from "~/api/features/ChangeMenuSyncMode/abstractions.js";
import { ChangeMenuSlugUseCase } from "~/api/features/ChangeMenuSlug/abstractions/index.js";
import { GetMenuCopiesUseCase } from "~/api/features/GetMenuCopies/abstractions.js";
import { GetMenuSourceChangesUseCase } from "~/api/features/GetMenuSourceChanges/abstractions.js";
import { SyncMenuCopyUseCase } from "~/api/features/SyncMenuCopy/abstractions.js";
import { RestoreMenuNodesUseCase } from "~/api/features/RestoreMenuNodes/abstractions.js";
import type { RestoreMenuNodesInput } from "~/api/features/RestoreMenuNodes/abstractions.js";
import { DetachMenuCopyUseCase } from "~/api/features/DetachMenuCopy/abstractions.js";
import type { DetachMenuCopyInput } from "~/api/features/DetachMenuCopy/abstractions.js";
import { DuplicateMenuGroupUseCase } from "~/api/features/DuplicateMenuGroup/abstractions.js";
import type { DuplicateMenuGroupInput } from "~/api/features/DuplicateMenuGroup/abstractions.js";
import { RetryMenuGroupDuplicateUseCase } from "~/api/features/RetryMenuGroupDuplicate/abstractions.js";
import { GetMenuGroupDuplicateStatusUseCase } from "~/api/features/GetMenuGroupDuplicateStatus/abstractions.js";
import { CheckMenuSlugUseCase } from "~/api/features/CheckMenuSlug/abstractions.js";
import { GetMenuGroupSlugLockUseCase } from "~/api/features/GetMenuGroupSlugLock/abstractions.js";
import type { CheckMenuSlugInput } from "~/api/features/CheckMenuSlug/abstractions.js";
import type { ChangeMenuSlugInput } from "~/api/features/ChangeMenuSlug/abstractions/index.js";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";

interface IGroupIdArgs {
    groupId: string;
}

interface IMenuIdArgs {
    menuId: string;
}

interface IRevisionIdArgs {
    revisionId: string;
}

interface ICreateMenuArgs {
    input: CreateMenuUseCase.Input;
}

interface ICreateMenuCopyArgs {
    input: CreateMenuCopyUseCase.Input;
}

interface IPreviewMenuCopyArgs {
    menuId: string;
    language: string;
}

interface IUpdateMenuArgs {
    input: UpdateMenuUseCase.Input;
}

interface IPublishMenuArgs {
    revisionId: string;
    token: MenuEditToken;
}

interface IUnpublishMenuArgs {
    menuId: string;
    token: MenuEditToken;
}

class NavigationMenuSchema_ implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("navigationMenus/NavigationMenuSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type NavigationMenuError {
                code: String
                message: String
                data: JSON
                stack: String
            }

            type NavigationMenuListMeta {
                cursor: String
                hasMoreItems: Boolean!
                totalCount: Int!
            }

            type NavigationMenuIdentity {
                id: ID
                displayName: String
                type: String
            }

            type NavigationMenu {
                id: ID!
                menuId: ID!
                version: Int!
                status: String!
                locked: Boolean!
                title: String!
                language: String
                tree: JSON!
                settings: JSON!
                savedOn: String!
                createdOn: String!
                savedBy: NavigationMenuIdentity
                createdBy: NavigationMenuIdentity
            }

            type NavigationMenuGroup {
                groupId: ID!
                rootMenuId: ID!
                slug: String!
                duplicating: Boolean!
                slugLocked: Boolean!
            }

            type NavigationMenuRecord {
                menuId: ID!
                groupId: ID!
                source: ID
                syncMode: String
            }

            type NavigationMenuRecordResponse {
                data: NavigationMenuRecord
                error: NavigationMenuError
            }

            type NavigationMenuEditToken {
                systemStamp: String
                savedOn: String!
                latestRevisionId: ID!
                publishedRevisionId: ID
            }

            input NavigationMenuEditTokenInput {
                systemStamp: String
                savedOn: String!
                latestRevisionId: ID!
                publishedRevisionId: ID
            }

            type NavigationMenuDetails {
                menu: NavigationMenu!
                group: NavigationMenuGroup!
                record: NavigationMenuRecord!
                publishedRevisionId: ID
                token: NavigationMenuEditToken!
            }

            type NavigationMenuListItem {
                menuId: ID!
                title: String!
                language: String
                status: String!
                version: Int!
                savedOn: String!
                savedBy: NavigationMenuIdentity
                groupId: ID!
                slug: String!
                isRoot: Boolean!
                duplicating: Boolean!
                publishedRevisionId: ID
            }

            type NavigationMenuRevisionItem {
                id: ID!
                version: Int!
                status: String!
                savedOn: String!
                savedBy: NavigationMenuIdentity
                bySync: Boolean!
            }

            type NavigationMenuDetailsResponse {
                data: NavigationMenuDetails
                error: NavigationMenuError
            }

            type NavigationMenuWriteResult {
                menu: NavigationMenu!
                token: NavigationMenuEditToken!
                warnings: [NavigationSettingsWarning!]
                syncModeChanged: String
            }

            type NavigationMenuWriteResultResponse {
                data: NavigationMenuWriteResult
                error: NavigationMenuError
            }

            type NavigationMenuCopyPreview {
                nodes: Int!
                mapped: Int!
                missingTranslation: Int!
                needsTranslation: Int!
                languageTaken: Boolean!
            }

            type NavigationMenuCopyPreviewResponse {
                data: NavigationMenuCopyPreview
                error: NavigationMenuError
            }

            type NavigationMenuTranslationFlags {
                nodes: Int!
                translated: Int!
                needsTranslation: Int!
                missingTranslation: Int!
            }

            type NavigationMenuCopyStatus {
                menuId: ID!
                title: String!
                language: String
                status: String!
                syncMode: String!
                sourceHasChanges: Boolean!
                syncPending: Boolean!
                syncRecommended: Boolean!
                publishPending: Boolean!
                flags: NavigationMenuTranslationFlags!
                syncError: NavigationMenuBuildError
            }

            type NavigationMenuCopyRoot {
                menuId: ID!
                title: String!
                language: String
                status: String!
            }

            type NavigationMenuCopies {
                rootMenuId: ID!
                root: NavigationMenuCopyRoot!
                copies: [NavigationMenuCopyStatus!]!
            }

            type NavigationMenuCopiesResponse {
                data: NavigationMenuCopies
                error: NavigationMenuError
            }

            type NavigationMenuSourceChange {
                kind: String!
                sourceNodeId: ID!
                nodeId: ID
                title: String
                settings: [String!]
                fieldLabels: [String!]
            }

            type NavigationMenuSourceChangesResponse {
                data: [NavigationMenuSourceChange!]
                error: NavigationMenuError
            }

            type NavigationMenuGroupResponse {
                data: NavigationMenuGroup
                error: NavigationMenuError
            }

            type NavigationMenuSlugOwner {
                groupId: ID!
                rootMenuId: ID!
                title: String!
            }

            type NavigationMenuSlugCheck {
                available: Boolean!
                takenBy: NavigationMenuSlugOwner
            }

            type NavigationMenuSlugCheckResponse {
                data: NavigationMenuSlugCheck
                error: NavigationMenuError
            }

            type NavigationMenuListResponse {
                data: [NavigationMenuListItem!]
                meta: NavigationMenuListMeta
                error: NavigationMenuError
            }

            type NavigationMenuRevisionListResponse {
                data: [NavigationMenuRevisionItem!]
                error: NavigationMenuError
            }

            type NavigationMenuDuplicateStatus {
                duplicating: Boolean!
                running: Boolean!
                created: Int!
                total: Int!
            }

            type NavigationMenuDuplicateStatusResponse {
                data: NavigationMenuDuplicateStatus
                error: NavigationMenuError
            }

            type NavigationMenuSummaryBuild {
                building: Boolean!
                builtAt: String
                error: NavigationMenuBuildError
                failedLanguages: Int!
                languages: Int!
            }

            type NavigationMenuSummaryDuplicate {
                created: Int!
                total: Int!
                running: Boolean!
            }

            type NavigationMenuSummaryIssues {
                broken: Int!
                urlNotBuilt: Int!
                unknownType: Int!
                queryInvalid: Int!
            }

            type NavigationMenuSummaryTranslation {
                nodes: Int!
                translated: Int!
                needsTranslation: Int!
                missingTranslation: Int!
            }

            type NavigationMenuSummary {
                menuId: ID!
                title: String!
                language: String
                status: String!
                version: Int!
                savedOn: String!
                savedBy: NavigationMenuIdentity!
                modifiedBySync: Boolean!
                groupId: String!
                slug: String!
                isRoot: Boolean!
                rootMenuId: String
                copyCount: Int!
                syncMode: String
                publishedRevisionId: String
                changesPending: Boolean!
                slugConflict: Boolean!
                duplicating: Boolean!
                duplicate: NavigationMenuSummaryDuplicate
                build: NavigationMenuSummaryBuild!
                issues: NavigationMenuSummaryIssues!
                translation: NavigationMenuSummaryTranslation
                syncError: NavigationMenuBuildError
                needsAttention: Boolean!
            }

            type NavigationMenuSummaryList {
                items: [NavigationMenuSummary!]!
                truncated: Boolean!
            }

            type NavigationMenuSummaryListResponse {
                data: NavigationMenuSummaryList
                error: NavigationMenuError
            }

            type NavigationMenuBooleanResponse {
                data: Boolean
                error: NavigationMenuError
            }

            input NavigationMenuCreateInput {
                title: String!
                slug: String!
                language: String
                tree: JSON
            }

            input NavigationMenuCopyInput {
                menuId: ID!
                language: String!
                syncMode: String
            }

            input NavigationMenuUpdateInput {
                menuId: ID!
                token: NavigationMenuEditTokenInput!
                title: String
                tree: JSON
                settings: JSON
            }

            type NavigationMenusQuery {
                getMenu(menuId: ID!, revision: String): NavigationMenuDetailsResponse!
                listMenus(
                    search: String
                    language: String
                    limit: Int
                    after: String
                ): NavigationMenuListResponse!
                listMenuSummaries: NavigationMenuSummaryListResponse!
                listMenuRevisions(menuId: ID!): NavigationMenuRevisionListResponse!
                previewMenuCopy(menuId: ID!, language: String!): NavigationMenuCopyPreviewResponse!
                getMenuCopies(menuId: ID!): NavigationMenuCopiesResponse!
                getMenuSourceChanges(menuId: ID!): NavigationMenuSourceChangesResponse!
                checkMenuSlug(slug: String!, groupId: ID): NavigationMenuSlugCheckResponse!
                getMenuGroupDuplicateStatus(groupId: ID!): NavigationMenuDuplicateStatusResponse!
            }

            type NavigationMenusMutation {
                createMenu(input: NavigationMenuCreateInput!): NavigationMenuWriteResultResponse!
                createMenuCopy(input: NavigationMenuCopyInput!): NavigationMenuWriteResultResponse!
                updateMenu(input: NavigationMenuUpdateInput!): NavigationMenuWriteResultResponse!
                publishMenu(
                    revisionId: ID!
                    token: NavigationMenuEditTokenInput!
                ): NavigationMenuWriteResultResponse!
                unpublishMenu(
                    menuId: ID!
                    token: NavigationMenuEditTokenInput!
                ): NavigationMenuWriteResultResponse!
                deleteMenu(menuId: ID!): NavigationMenuBooleanResponse!
                deleteMenuRevision(revisionId: ID!): NavigationMenuBooleanResponse!
                changeMenuSlug(groupId: ID!, slug: String!): NavigationMenuGroupResponse!
                changeMenuSyncMode(menuId: ID!, syncMode: String!): NavigationMenuRecordResponse!
                syncMenuCopy(menuId: ID!): NavigationMenuBooleanResponse!
                detachMenuCopy(menuId: ID!, slug: String!): NavigationMenuGroupResponse!
                duplicateMenuGroup(
                    menuId: ID!
                    slug: String!
                    title: String!
                ): NavigationMenuGroupResponse!
                retryMenuGroupDuplicate(groupId: ID!): NavigationMenuBooleanResponse!
                restoreMenuNodes(
                    menuId: ID!
                    nodeIds: [ID!]!
                    token: NavigationMenuEditTokenInput!
                ): NavigationMenuWriteResultResponse!
            }

            extend type Query {
                navigationMenus: NavigationMenusQuery!
            }

            extend type Mutation {
                navigationMenus: NavigationMenusMutation!
            }
        `);

        builder.addResolver({
            path: "Query.navigationMenus",
            dependencies: [],
            resolver: () => () => ({})
        });

        builder.addResolver({
            path: "Mutation.navigationMenus",
            dependencies: [],
            resolver: () => () => ({})
        });

        builder.addResolver<GetMenuInput>({
            path: "NavigationMenusQuery.getMenu",
            dependencies: [GetMenuUseCase],
            resolver: (getMenu: GetMenuUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await getMenu.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<ListMenusInput>({
            path: "NavigationMenusQuery.listMenus",
            dependencies: [ListMenusUseCase],
            resolver: (listMenus: ListMenusUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await listMenus.execute(args);
                    if (result.isFail()) {
                        return new ListErrorResponse(result.error);
                    }
                    return new ListResponse(result.value.items, result.value.meta);
                };
            }
        });

        builder.addResolver({
            path: "NavigationMenusQuery.listMenuSummaries",
            dependencies: [ListMenuSummariesUseCase],
            resolver: (listMenuSummaries: ListMenuSummariesUseCase.Interface) => {
                return async () => {
                    const result = await listMenuSummaries.execute();
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IMenuIdArgs>({
            path: "NavigationMenusQuery.listMenuRevisions",
            dependencies: [ListMenuRevisionsUseCase],
            resolver: (listMenuRevisions: ListMenuRevisionsUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await listMenuRevisions.execute(args.menuId);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<ICreateMenuArgs>({
            path: "NavigationMenusMutation.createMenu",
            dependencies: [CreateMenuUseCase],
            resolver: (createMenu: CreateMenuUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await createMenu.execute(args.input);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<ICreateMenuCopyArgs>({
            path: "NavigationMenusMutation.createMenuCopy",
            dependencies: [CreateMenuCopyUseCase],
            resolver: (createMenuCopy: CreateMenuCopyUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await createMenuCopy.execute(args.input);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IPreviewMenuCopyArgs>({
            path: "NavigationMenusQuery.previewMenuCopy",
            dependencies: [PreviewMenuCopyUseCase],
            resolver: (previewMenuCopy: PreviewMenuCopyUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await previewMenuCopy.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IMenuIdArgs>({
            path: "NavigationMenusQuery.getMenuCopies",
            dependencies: [GetMenuCopiesUseCase],
            resolver: (getMenuCopies: GetMenuCopiesUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await getMenuCopies.execute(args.menuId);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IMenuIdArgs>({
            path: "NavigationMenusQuery.getMenuSourceChanges",
            dependencies: [GetMenuSourceChangesUseCase],
            resolver: (getMenuSourceChanges: GetMenuSourceChangesUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await getMenuSourceChanges.execute(args.menuId);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IUpdateMenuArgs>({
            path: "NavigationMenusMutation.updateMenu",
            dependencies: [UpdateMenuUseCase],
            resolver: (updateMenu: UpdateMenuUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await updateMenu.execute(args.input);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        /**
         * Security: the schema has no `origin` argument. The origin is always "editor", because the
         * use case skips the stale-form guard and tree validation for the "system" origin.
         */
        builder.addResolver<IPublishMenuArgs>({
            path: "NavigationMenusMutation.publishMenu",
            dependencies: [PublishMenuUseCase],
            resolver: (publishMenu: PublishMenuUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await publishMenu.execute({
                        revisionId: args.revisionId,
                        token: args.token,
                        origin: "editor"
                    });
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IUnpublishMenuArgs>({
            path: "NavigationMenusMutation.unpublishMenu",
            dependencies: [UnpublishMenuUseCase],
            resolver: (unpublishMenu: UnpublishMenuUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await unpublishMenu.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IMenuIdArgs>({
            path: "NavigationMenusMutation.deleteMenu",
            dependencies: [DeleteMenuUseCase],
            resolver: (deleteMenu: DeleteMenuUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await deleteMenu.execute(args.menuId);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(true);
                };
            }
        });

        builder.addResolver<IRevisionIdArgs>({
            path: "NavigationMenusMutation.deleteMenuRevision",
            dependencies: [DeleteMenuRevisionUseCase],
            resolver: (deleteMenuRevision: DeleteMenuRevisionUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await deleteMenuRevision.execute(args.revisionId);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(true);
                };
            }
        });

        builder.addResolver<ChangeMenuSlugInput>({
            path: "NavigationMenusMutation.changeMenuSlug",
            dependencies: [ChangeMenuSlugUseCase],
            resolver: (changeMenuSlug: ChangeMenuSlugUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await changeMenuSlug.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<ChangeMenuSyncModeInput>({
            path: "NavigationMenusMutation.changeMenuSyncMode",
            dependencies: [ChangeMenuSyncModeUseCase],
            resolver: (changeMenuSyncMode: ChangeMenuSyncModeUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await changeMenuSyncMode.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IMenuIdArgs>({
            path: "NavigationMenusMutation.syncMenuCopy",
            dependencies: [SyncMenuCopyUseCase],
            resolver: (syncMenuCopy: SyncMenuCopyUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await syncMenuCopy.execute(args.menuId);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(true);
                };
            }
        });

        builder.addResolver<DetachMenuCopyInput>({
            path: "NavigationMenusMutation.detachMenuCopy",
            dependencies: [DetachMenuCopyUseCase],
            resolver: (detachMenuCopy: DetachMenuCopyUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await detachMenuCopy.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<DuplicateMenuGroupInput>({
            path: "NavigationMenusMutation.duplicateMenuGroup",
            dependencies: [DuplicateMenuGroupUseCase],
            resolver: (duplicateMenuGroup: DuplicateMenuGroupUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await duplicateMenuGroup.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<IGroupIdArgs>({
            path: "NavigationMenusMutation.retryMenuGroupDuplicate",
            dependencies: [RetryMenuGroupDuplicateUseCase],
            resolver: (retryMenuGroupDuplicate: RetryMenuGroupDuplicateUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await retryMenuGroupDuplicate.execute(args.groupId);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(true);
                };
            }
        });

        builder.addResolver<IGroupIdArgs>({
            path: "NavigationMenusQuery.getMenuGroupDuplicateStatus",
            dependencies: [GetMenuGroupDuplicateStatusUseCase],
            resolver: (getStatus: GetMenuGroupDuplicateStatusUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await getStatus.execute(args.groupId);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<CheckMenuSlugInput>({
            path: "NavigationMenusQuery.checkMenuSlug",
            dependencies: [CheckMenuSlugUseCase],
            resolver: (checkMenuSlug: CheckMenuSlugUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await checkMenuSlug.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<unknown, NavigationMenuGroup>({
            path: "NavigationMenuGroup.slugLocked",
            dependencies: [GetMenuGroupSlugLockUseCase],
            resolver: (getSlugLock: GetMenuGroupSlugLockUseCase.Interface) => {
                return async ({ parent }) => {
                    const result = await getSlugLock.execute(parent.groupId);
                    if (result.isFail()) {
                        throw result.error;
                    }
                    return result.value;
                };
            }
        });

        builder.addResolver<RestoreMenuNodesInput>({
            path: "NavigationMenusMutation.restoreMenuNodes",
            dependencies: [RestoreMenuNodesUseCase],
            resolver: (restoreMenuNodes: RestoreMenuNodesUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await restoreMenuNodes.execute(args);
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

export const NavigationMenuSchema = GraphQLSchemaFactory.createImplementation({
    implementation: NavigationMenuSchema_,
    dependencies: []
});
