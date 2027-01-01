import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { FOLDER_MODEL_ID } from "@webiny/api-aco/domain/folder/folder.model.js";
import { CreateFolderUseCase } from "@webiny/api-aco/features/folder/CreateFolder/abstractions.js";
import { UpdateFolderUseCase } from "@webiny/api-aco/features/folder/UpdateFolder/abstractions.js";
import { SecurityStorageOperations } from "@webiny/api-core/features/security/shared/abstractions.js";
import { KeyValueStore } from "@webiny/api-core/features/keyValueStore/abstractions.js";
import { CreateEntryRevisionFromUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/abstractions.js";
import { DeleteEntryRevisionUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntryRevision/abstractions.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/abstractions.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/abstractions.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/abstractions.js";
import { ModelCache } from "@webiny/api-headless-cms/features/contentModel/shared/abstractions.js";
import { UpdateModelUseCase } from "@webiny/api-headless-cms/features/contentModel/UpdateModel/abstractions.js";
import { CreateGroupUseCase } from "@webiny/api-headless-cms/features/contentModelGroup/CreateGroup/abstractions.js";
import { DeleteGroupStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/index.js";
import { DeleteModelStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/index.js";
import { ListGroupsStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/index.js";
import { body } from "./cmsContent.js";
import { createEntry } from "./cmsContent.js";
import { createModel } from "./cmsContent.js";
import { editCmsContent } from "./cmsContent.js";
import { field } from "./cmsContent.js";
import { FOLDER_TYPE } from "./cmsContent.js";
import { getModel } from "./cmsContent.js";
import { title } from "./cmsContent.js";
import { unwrap } from "./cmsContent.js";
import { editTenantData } from "./tenantData.js";
import { role } from "./tenantData.js";
import { storeKeyValue } from "./tenantData.js";

type Scope = TenantScope.Interface;

interface FolderInput {
    slug: string;
    parentId?: string;
    permissions?: object[];
}

const OWNER = [{ target: "admin:owner", level: "owner" }];

const createFolder = async (scope: Scope, { slug, parentId, permissions = [] }: FolderInput) => {
    const input = { title: slug, slug, type: FOLDER_TYPE, parentId, permissions };
    return (await unwrap(scope.resolve(CreateFolderUseCase).execute(input as never))).id;
};

const deleteEntry = async (scope: Scope, { model, id }: { model: string; id: string }) => {
    const found = await getModel(scope, model);
    await unwrap(scope.resolve(DeleteEntryUseCase).execute(found, id, { permanently: true }));
};

/* As the admin does it, but without checking first that nothing is left in it. */
const deleteFolder = (scope: Scope, { id }: { id: string }) => {
    return deleteEntry(scope, { model: FOLDER_MODEL_ID, id });
};

interface ArticleUpdate {
    id: string;
    version?: number;
    values: object;
}

const updateArticle = async (scope: Scope, { id, version = 1, values }: ArticleUpdate) => {
    const article = await getModel(scope, "article");
    const update = scope.resolve(UpdateEntryUseCase);
    await unwrap(update.execute(article, `${id}#000${version}`, { values } as never));
};

/* Without checking first that no model is in it. */
const deleteGroup = async (scope: Scope, slug: string) => {
    const tenant = scope.tenant.id;
    const groups = await scope.resolve(ListGroupsStorageOperation).execute({ where: { tenant } });
    const group = groups.find(group => group.slug === slug)!;
    await scope.resolve(DeleteGroupStorageOperation).execute({ group });
};

const deleteModelAndGroup = async (scope: Scope) => {
    const model = await getModel(scope, "obsolete");
    await scope.resolve(DeleteModelStorageOperation).execute({ model: model as never });
    await deleteGroup(scope, "obsolete");
};

/* Its models stay, and are in the new one. Answers with the new one's id. */
const replaceBlogGroup = async (scope: Scope): Promise<string> => {
    await deleteGroup(scope, "blog");
    const create = scope.resolve(CreateGroupUseCase);
    return (await unwrap(create.execute({ name: "New blog", slug: "blog" }))).id;
};

/* What a later change deletes or moves. */
const writeMoreContent = async (scope: Scope) => {
    const group = await unwrap(
        scope.resolve(CreateGroupUseCase).execute({ name: "Obsolete", slug: "obsolete" })
    );
    const obsolete = await createModel(scope, "Obsolete", group.slug, [title, body]);
    await createEntry(scope, obsolete, "obsolete-entry");

    // Three levels, with an article in the last one.
    const old = await createFolder(scope, { slug: "old", permissions: OWNER });
    const older = await createFolder(scope, { slug: "older", parentId: old });
    const oldest = await createFolder(scope, { slug: "oldest", parentId: older });
    const article = await getModel(scope, "article");
    await createEntry(scope, article, "in-oldest", { location: { folderId: oldest } });
    const empty = await createFolder(scope, { slug: "empty", permissions: OWNER });
    return { old, older, oldest, empty };
};

/* Adds, changes and deletes something of every kind. Answers with the new folders. */
const changeEverything = async (scope: Scope, folders: Record<string, string>) => {
    await editTenantData(scope);
    await storeKeyValue(scope, { key: "settings", value: { theme: "dark" } });
    await editCmsContent(scope);

    await deleteEntry(scope, { model: "obsolete", id: "obsolete-entry" });
    await deleteModelAndGroup(scope);
    const group = await unwrap(
        scope.resolve(CreateGroupUseCase).execute({ name: "News", slug: "news" })
    );
    const story = await createModel(scope, "Story", group.slug, [title, body]);
    await createEntry(scope, story, "first-story");

    await unwrap(
        scope.resolve(UpdateModelUseCase).execute("article", {
            fields: [title, field("text", "summary")],
            layout: [["title"], ["summary"]]
        } as never)
    );
    const article = await getModel(scope, "article");
    const values = { title: "summed-up", summary: "Short" };
    await createEntry(scope, article, "summed-up", { values });

    await deleteEntry(scope, { model: "article", id: "in-oldest" });
    await deleteFolder(scope, { id: folders.oldest });
    await deleteFolder(scope, { id: folders.older });
    await deleteFolder(scope, { id: folders.old });

    // Deep, so that one of them is read before the folder it's in.
    const created: string[] = [];
    for (const slug of ["one", "two", "three", "four", "five"]) {
        const parentId = created.at(-1);
        const permissions = parentId ? [] : OWNER;
        created.push(await createFolder(scope, { slug, parentId, permissions }));
    }
    await createEntry(scope, article, "filed", { location: { folderId: created[4] } });
    await unwrap(
        scope.resolve(UpdateFolderUseCase).execute(folders.child, { parentId: created[4] })
    );
    return created;
};

/* One change to each of these records. The two storages get different `text`, or the same. */
const changeSome = async (scope: Scope, { text }: { text: string }) => {
    await updateArticle(scope, { id: "plain", values: { title: text } });
    const security = scope.resolve(SecurityStorageOperations);
    await security.updateRole({ role: { ...role("editor"), name: text } as never });
    await storeKeyValue(scope, { key: "settings", value: text });
};

export const catchUpActions = {
    writeMoreContent,
    changeEverything: (scope: Scope, { folders }: { folders: Record<string, string> }) => {
        return changeEverything(scope, folders);
    },
    changeSome,
    updateArticle,
    deleteEntry,
    deleteFolder,
    deleteModelAndGroup,
    replaceBlogGroup,
    createFolder,
    deleteKeyValue: (scope: Scope, { key }: { key: string }) => {
        return unwrap(scope.resolve(KeyValueStore).delete(key));
    },
    /* `null` moves it out of all others. */
    moveFolder: async (scope: Scope, { id, parentId }: { id: string; parentId: string | null }) => {
        await unwrap(scope.resolve(UpdateFolderUseCase).execute(id, { parentId }));
    },
    /* Whoever may change them isn't what these tests are about. */
    setFolderPermissions: async (
        scope: Scope,
        { id, permissions }: { id: string; permissions: object[] }
    ) => {
        const model = await getModel(scope, FOLDER_MODEL_ID);
        const input = { values: { permissions } } as never;
        await unwrap(scope.resolve(UpdateEntryUseCase).execute(model, `${id}#0001`, input));
    },
    createGroup: async (scope: Scope, { name, slug }: { name: string; slug: string }) => {
        const create = scope.resolve(CreateGroupUseCase);
        return (await unwrap(create.execute({ name, slug }))).id;
    },
    /* A model of the blog, with a title and a text. Its API names come from its name. */
    createModel: async (scope: Scope, { name, modelId }: { name: string; modelId?: string }) => {
        return (await createModel(scope, name, "blog", [title, body], modelId)).modelId;
    },
    /* Without checking first that it has no entries. */
    deleteModel: async (scope: Scope, { model }: { model: string }) => {
        const found = await getModel(scope, model);
        await scope.resolve(DeleteModelStorageOperation).execute({ model: found as never });
        scope.resolve(ModelCache).clear();
    },
    createEntryOf: async (scope: Scope, { model, id, ...input }: { model: string; id: string }) => {
        return createEntry(scope, await getModel(scope, model), id, input);
    },
    addRevisionOf: async (scope: Scope, { model, id }: { model: string; id: string }) => {
        const found = await getModel(scope, model);
        const createRevision = scope.resolve(CreateEntryRevisionFromUseCase);
        return (await unwrap(createRevision.execute(found, id, {} as never))).id;
    },
    deleteRevisionOf: async (scope: Scope, { model, id }: { model: string; id: string }) => {
        const found = await getModel(scope, model);
        await unwrap(scope.resolve(DeleteEntryRevisionUseCase).execute(found, id));
    },
    /* Adds a second text field to the ones that `createModel` gives a model. */
    addSummary: async (scope: Scope, { model }: { model: string }) => {
        const fields = [title, body, field("text", "summary")];
        const layout = fields.map(({ id }) => [id]);
        const update = scope.resolve(UpdateModelUseCase);
        await unwrap(update.execute(model, { fields, layout } as never));
    },
    listEntriesOf: async (scope: Scope, { model, where }: { model: string; where?: object }) => {
        const list = scope.resolve(ListLatestEntriesUseCase);
        const params = { where } as never;
        const { entries } = await unwrap(list.execute(await getModel(scope, model), params));
        return entries.map(entry => entry.id).sort();
    },
    createObsoleteEntry: async (scope: Scope, { id }: { id: string }) => {
        return createEntry(scope, await getModel(scope, "obsolete"), id);
    }
};
