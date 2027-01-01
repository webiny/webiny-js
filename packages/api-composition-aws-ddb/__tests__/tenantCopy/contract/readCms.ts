import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { FolderPermissionsRepository } from "@webiny/api-aco/features/flp/FolderPermissionsRepository/abstractions.js";
import { FOLDER_MODEL_ID } from "@webiny/api-aco/domain/folder/folder.model.js";
import { GetLatestEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetLatestEntriesByIds/abstractions.js";
import { GetPublishedEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/abstractions.js";
import { GetRevisionsByEntryIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetRevisionsByEntryId/abstractions.js";
import { ListDeletedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/abstractions.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/abstractions.js";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/abstractions.js";
import { ListGroupsStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/index.js";
import { ListModelsStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { FOLDER_TYPE } from "./cmsContent.js";
import { getModel } from "./cmsContent.js";
import { unwrap } from "./cmsContent.js";

/* Postgres returns the two flags with a revision, and DynamoDB doesn't. The ids below cover them. */
const withoutFlags = ({ isLatest: _, isPublished: __, ...entry }: any) => entry;

/* Postgres stores the flags of every group and model, and DynamoDB only the ones that were given. */
const withFlags = <T extends object>(item: T) => ({ isPlugin: false, isPrivate: false, ...item });

const idsOf = (entries: CmsEntry[]) => entries.map(entry => entry.id).sort();

/* Reads by id only, which works the same on every storage, also without an OpenSearch index. */
export const readCms = async (
    scope: TenantScope.Interface,
    { articles, folders }: { articles: string[]; folders: string[] }
) => {
    const tenant = scope.tenant.id;
    const groups = await scope.resolve(ListGroupsStorageOperation).execute({ where: { tenant } });
    const models = await scope.resolve(ListModelsStorageOperation).execute({ where: { tenant } });

    const readEntries = async (modelId: string, ids: string[]) => {
        const model = await getModel(scope, modelId);
        const revisions: Record<string, unknown[]> = {};
        for (const id of ids) {
            const found = await unwrap(
                scope.resolve(GetRevisionsByEntryIdUseCase).execute(model, id)
            );
            revisions[id] = found.map(withoutFlags).sort((a, b) => a.version - b.version);
        }
        const firstIds = ids.map(id => `${id}#0001`);
        const latest = scope.resolve(GetLatestEntriesByIdsUseCase);
        const published = scope.resolve(GetPublishedEntriesByIdsUseCase);
        return {
            revisions,
            latest: idsOf(await unwrap(latest.execute(model, firstIds))),
            published: idsOf(await unwrap(published.execute(model, firstIds)))
        };
    };

    return {
        groups: groups.map(withFlags).sort((a, b) => a.id.localeCompare(b.id)),
        models: models.map(withFlags).sort((a, b) => a.modelId.localeCompare(b.modelId)),
        articles: await readEntries("article", articles),
        folders: await readEntries(FOLDER_MODEL_ID, folders)
    };
};

export const listCms = async (scope: TenantScope.Interface) => {
    const model = await getModel(scope, "article");
    const list = async (useCase: ListLatestEntriesUseCase.Interface, params = {}) => {
        const result = await unwrap(useCase.execute(model, { limit: 100, ...params }));
        return idsOf(result.entries);
    };
    const folders = await scope
        .resolve(FolderPermissionsRepository)
        .list({ where: { type: FOLDER_TYPE } });

    return {
        latest: await list(scope.resolve(ListLatestEntriesUseCase)),
        published: await list(scope.resolve(ListPublishedEntriesUseCase)),
        binned: await list(scope.resolve(ListDeletedEntriesUseCase)),
        found: await list(scope.resolve(ListLatestEntriesUseCase), { search: "quokkas" }),
        folders: Object.fromEntries(
            folders.map(({ path, permissions }) => [
                path,
                permissions.map(({ target, level }) => `${target} ${level}`).sort()
            ])
        )
    };
};
