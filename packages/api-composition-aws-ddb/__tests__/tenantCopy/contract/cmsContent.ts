import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { CreateFolderUseCase } from "@webiny/api-aco/features/folder/CreateFolder/abstractions.js";
import { UpdateFolderUseCase } from "@webiny/api-aco/features/folder/UpdateFolder/abstractions.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/abstractions.js";
import { CreateEntryRevisionFromUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/abstractions.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/abstractions.js";
import { DeleteEntryRevisionUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntryRevision/abstractions.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/abstractions.js";
import { UnpublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/abstractions.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/abstractions.js";
import { CreateModelUseCase } from "@webiny/api-headless-cms/features/contentModel/CreateModel/abstractions.js";
import { ModelsFetcher } from "@webiny/api-headless-cms/features/contentModel/shared/abstractions.js";
import { UpdateModelUseCase } from "@webiny/api-headless-cms/features/contentModel/UpdateModel/abstractions.js";
import { CreateGroupUseCase } from "@webiny/api-headless-cms/features/contentModelGroup/CreateGroup/abstractions.js";
import { DeleteModelStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";

export const FOLDER_TYPE = "cms:article";

const HOUR = 3600;

export const field = (type: string, fieldId: string) => ({
    id: fieldId,
    fieldId,
    storageId: `${type}@${fieldId}`,
    type,
    label: fieldId
});

export const title = field("text", "title");
export const body = field("long-text", "body");
/* Its values stay in the entries after it's removed from the model. */
const removed = field("long-text", "removed");

export const unwrap = async <T>(
    promise: Promise<{ isFail(): boolean; value: T; error: unknown }>
): Promise<T> => {
    const result = await promise;
    if (result.isFail()) {
        throw result.error;
    }
    return result.value;
};

export const getModel = (scope: TenantScope.Interface, modelId: string): Promise<CmsModel> => {
    return unwrap(scope.resolve(ModelsFetcher).fetchById(modelId));
};

/* `group` is the slug of its group: that is what a model stores. */
export const createModel = (
    scope: TenantScope.Interface,
    name: string,
    group: string,
    fields: object[],
    modelId = name.toLowerCase()
) =>
    unwrap(
        scope.resolve(CreateModelUseCase).execute({
            name,
            modelId,
            singularApiName: name,
            pluralApiName: `${name}s`,
            group,
            fields,
            layout: fields.map(({ id }: any) => [id]),
            titleFieldId: "title"
        } as never)
    );

export const createEntry = (
    scope: TenantScope.Interface,
    model: CmsModel,
    id: string,
    input: Record<string, unknown> = {}
) => {
    const values = { title: id, body: `The text of ${id}` };
    return unwrap(
        scope.resolve(CreateEntryUseCase).execute(model, { id, values, ...input } as never)
    );
};

export const writeCmsContent = async (scope: TenantScope.Interface) => {
    const group = await unwrap(
        scope.resolve(CreateGroupUseCase).execute({ name: "Blog", slug: "blog" })
    );
    const article = await createModel(scope, "Article", group.slug, [title, body, removed]);
    const publish = scope.resolve(PublishEntryUseCase);
    const createRevision = scope.resolve(CreateEntryRevisionFromUseCase);

    await createEntry(scope, article, "plain", {
        values: { title: "plain", body: "About quokkas", removed: "Kept text" }
    });

    /* Revision 1 was published, 2 is published, 3 is the latest draft. */
    await createEntry(scope, article, "revisions");
    await unwrap(publish.execute(article, "revisions#0001"));
    await unwrap(createRevision.execute(article, "revisions#0001", {} as never));
    await unwrap(publish.execute(article, "revisions#0002"));
    await unwrap(
        createRevision.execute(article, "revisions#0002", { values: { title: "draft" } } as never)
    );

    await createEntry(scope, article, "unpublished");
    await unwrap(publish.execute(article, "unpublished#0001"));
    await unwrap(scope.resolve(UnpublishEntryUseCase).execute(article, "unpublished#0001"));

    await createEntry(scope, article, "binned");
    await unwrap(
        scope.resolve(DeleteEntryUseCase).execute(article, "binned", { permanently: false })
    );

    const now = Math.floor(Date.now() / 1000);
    await createEntry(scope, article, "expired", { expiresAt: now - HOUR });
    await createEntry(scope, article, "expiring", { expiresAt: now + HOUR });

    await unwrap(
        scope.resolve(UpdateModelUseCase).execute("article", {
            fields: [title, body],
            layout: [["title"], ["body"]]
        } as never)
    );

    const task = await getModel(scope, "wbyTask");
    await createEntry(scope, task, "task", { values: { name: "Task", definitionId: "task" } });
    // The real model comes only with a license.
    await createEntry(scope, { ...article, modelId: "wbyRecordLock" }, "lock");

    const gone = await createModel(scope, "Gone", group.slug, [title, body]);
    await createEntry(scope, gone, "orphan");
    await scope.resolve(DeleteModelStorageOperation).execute({ model: gone as never });

    return writeFolders(scope);
};

/*
 * `parent/child/grandchild`, created the other way around: a copy reads folders by id, so it writes
 * each one before its parent.
 */
const writeFolders = async (scope: TenantScope.Interface) => {
    const create = scope.resolve(CreateFolderUseCase);
    const update = scope.resolve(UpdateFolderUseCase);
    const createFolder = (slug: string, permissions: object[]) =>
        unwrap(create.execute({ title: slug, slug, type: FOLDER_TYPE, permissions } as never));

    const grandchild = await createFolder("grandchild", []);
    const child = await createFolder("child", [{ target: "admin:editor", level: "editor" }]);
    const parent = await createFolder("parent", [{ target: "admin:owner", level: "owner" }]);
    await unwrap(update.execute(child.id, { parentId: parent.id }));
    await unwrap(update.execute(grandchild.id, { parentId: child.id }));
    return { grandchild: grandchild.id, child: child.id, parent: parent.id };
};

export const editCmsContent = async (scope: TenantScope.Interface) => {
    const article = await getModel(scope, "article");
    await unwrap(
        scope.resolve(UpdateEntryUseCase).execute(article, "plain#0001", {
            values: { title: "edited", body: "An edited text" }
        } as never)
    );
    await unwrap(
        scope.resolve(DeleteEntryUseCase).execute(article, "unpublished", { permanently: true })
    );
    await unwrap(scope.resolve(DeleteEntryRevisionUseCase).execute(article, "revisions#0003"));
    await createEntry(scope, article, "added");
};
