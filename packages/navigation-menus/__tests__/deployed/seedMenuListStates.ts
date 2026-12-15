/**
 * Seeds the navigation menu list states the public GraphQL API can reach, on a deployed
 * environment. Not a test (the runner only picks up `*.test.ts`) and not shipped (the package
 * builds `src` only). See README.md. Holds no URL, key or secret: both come from the environment.
 */

interface NavigationMenuNodeInput {
    id: string;
    type: string;
    title?: string;
    data: Record<string, unknown>;
    extensions: Record<string, unknown>;
    overrides?: Record<string, unknown>;
    hidden?: boolean;
    expandPlacement?: string;
    children: NavigationMenuNodeInput[];
}

interface EditToken {
    systemStamp: string | null;
    savedOn: string;
    latestRevisionId: string;
    publishedRevisionId: string | null;
}

interface WrittenMenu {
    id: string;
    menuId: string;
    title: string;
    language: string | null;
}

interface WriteResult {
    menu: WrittenMenu;
    token: EditToken;
}

interface GraphQLError {
    message: string;
}

type GraphQLData = Record<string, Record<string, Record<string, unknown>>>;

interface Envelope {
    data: unknown;
    error: unknown;
}

interface GraphQLEnvelope {
    data?: GraphQLData;
    errors?: GraphQLError[];
}

interface WriteError {
    code: string;
    message: string;
}

interface WriteResponse {
    data: WriteResult | null;
    error: WriteError | null;
}

interface CreateMenuVariables {
    title: string;
    slug: string;
    language?: string;
    tree: NavigationMenuNodeInput[];
}

interface Options {
    prefix: string;
    listModelId: string | undefined;
    listField: string | undefined;
}

const WRITE_FIELDS = /* GraphQL */ `
    data {
        menu {
            id
            menuId
            title
            language
        }
        token {
            systemStamp
            savedOn
            latestRevisionId
            publishedRevisionId
        }
    }
    error {
        code
        message
    }
`;

const CREATE_MENU = /* GraphQL */ `
    mutation SeedCreateMenu($input: NavigationMenuCreateInput!) {
        navigationMenus {
            createMenu(input: $input) {
                ${WRITE_FIELDS}
            }
        }
    }
`;

const CREATE_MENU_COPY = /* GraphQL */ `
    mutation SeedCreateMenuCopy($input: NavigationMenuCopyInput!) {
        navigationMenus {
            createMenuCopy(input: $input) {
                ${WRITE_FIELDS}
            }
        }
    }
`;

const UPDATE_MENU = /* GraphQL */ `
    mutation SeedUpdateMenu($input: NavigationMenuUpdateInput!) {
        navigationMenus {
            updateMenu(input: $input) {
                ${WRITE_FIELDS}
            }
        }
    }
`;

const PUBLISH_MENU = /* GraphQL */ `
    mutation SeedPublishMenu($revisionId: ID!, $token: NavigationMenuEditTokenInput!) {
        navigationMenus {
            publishMenu(revisionId: $revisionId, token: $token) {
                ${WRITE_FIELDS}
            }
        }
    }
`;

const ROOT_LANGUAGE = "en";
const COPY_LANGUAGES = ["de", "fr"];

const fail = (message: string): never => {
    console.error(message);
    process.exit(1);
};

const readOptions = (): Options => {
    const args = process.argv.slice(2);
    const valueOf = (flag: string): string | undefined => {
        const index = args.indexOf(flag);
        return index === -1 ? undefined : args[index + 1];
    };
    const prefix = valueOf("--prefix") ?? `seed-${Date.now()}`;
    if (!/^[a-z0-9][a-z0-9-]*$/.test(prefix)) {
        fail(`Invalid --prefix "${prefix}": use lowercase letters, digits and dashes.`);
    }
    const listModelId = valueOf("--list-model");
    const listField = valueOf("--list-field");
    if (!listModelId !== !listField) {
        fail("Pass --list-model and --list-field together, or neither.");
    }
    return { prefix, listModelId, listField };
};

const missingEnvironmentMessage =
    "Set WEBINY_API_URL (the GraphQL endpoint of the deployed API) and WEBINY_API_KEY " +
    "(an API key with navigation menus full access) and run again.";
const apiUrl: string = process.env.WEBINY_API_URL || fail(missingEnvironmentMessage);
const apiKey: string = process.env.WEBINY_API_KEY || fail(missingEnvironmentMessage);

const post = async (url: string, query: string, variables: object): Promise<GraphQLData> => {
    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({ query, variables })
    });
    if (!response.ok) {
        return fail(`HTTP ${response.status} from the API: ${await response.text()}`);
    }
    const envelope: GraphQLEnvelope = await response.json();
    if (envelope.errors?.length || !envelope.data) {
        return fail(`GraphQL error: ${JSON.stringify(envelope.errors ?? envelope)}`);
    }
    return envelope.data;
};

const request = async (query: string, variables: object): Promise<WriteResponse> => {
    const data = await post(apiUrl, query, variables);
    const [operation] = Object.values(data.navigationMenus);
    return operation as unknown as WriteResponse;
};

/** The CMS manage endpoint sits next to the main one: `/graphql` becomes `/cms/manage`. */
const cmsUrl = apiUrl.replace(/\/graphql\/?$/, "/cms/manage");

/** A CMS manage or website builder operation: the single field under its namespace, unwrapped. */
const unwrapEnvelope = (label: string, envelope: Envelope): unknown => {
    if (envelope.error) {
        return fail(`${label} failed: ${JSON.stringify(envelope.error)}`);
    }
    return envelope.data;
};

const cmsOperation = async (
    label: string,
    query: string,
    variables: object = {}
): Promise<unknown> => {
    const data = await post(cmsUrl, query, variables);
    const [operation] = Object.values(data);
    return unwrapEnvelope(label, operation as unknown as Envelope);
};

const nestedOperation = async (
    label: string,
    namespace: string,
    query: string,
    variables: object = {}
): Promise<unknown> => {
    const data = await post(apiUrl, query, variables);
    const [operation] = Object.values(data[namespace]);
    return unwrapEnvelope(label, operation as unknown as Envelope);
};

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

const unwrap = (label: string, response: WriteResponse): WriteResult => {
    if (response.error || !response.data) {
        return fail(`${label} failed: ${response.error?.code} ${response.error?.message}`);
    }
    return response.data;
};

const externalNode = (id: string, title: string, url: string): NavigationMenuNodeInput => ({
    id,
    type: "external",
    title,
    data: { url },
    extensions: {},
    children: []
});

const groupNode = (
    id: string,
    title: string,
    children: NavigationMenuNodeInput[]
): NavigationMenuNodeInput => ({
    id,
    type: "group",
    title,
    data: {},
    extensions: {},
    children
});

const createMenu = async (variables: CreateMenuVariables): Promise<WriteResult> => {
    const result = unwrap(
        `createMenu ${variables.slug}`,
        await request(CREATE_MENU, { input: variables })
    );
    console.log(`created   ${variables.slug}  menuId=${result.menu.menuId}`);
    return result;
};

const publishMenu = async (created: WriteResult): Promise<WriteResult> => {
    const result = unwrap(
        `publishMenu ${created.menu.menuId}`,
        await request(PUBLISH_MENU, { revisionId: created.menu.id, token: created.token })
    );
    console.log(`published menuId=${result.menu.menuId}`);
    return result;
};

const createCopy = async (menuId: string, language: string): Promise<WriteResult> => {
    const result = unwrap(
        `createMenuCopy ${menuId} ${language}`,
        await request(CREATE_MENU_COPY, { input: { menuId, language } })
    );
    console.log(`copy      ${language}  menuId=${result.menu.menuId}`);
    return result;
};

const EDITOR_LANGUAGE = "en-gb";
const THROWAWAY_MODEL_ID = "seed7cThrowaway";
const THROWAWAY_API_NAME = "SeedThrowaway";

interface ModelRef {
    modelId: string;
    name: string;
}

interface ListedModel {
    modelId: string;
    singularApiName: string;
    pluralApiName: string;
}

interface ListedEntry {
    id: string;
    entryId: string;
}

interface ListedPage {
    entryId: string;
    status: string;
}

interface ContentModelGroup {
    id: string;
    slug: string;
}

interface FieldRenderer {
    name: string;
}

interface ContentModelField {
    id: string;
    fieldId: string;
    type: string;
    label: string;
    storageId?: string;
    renderer: FieldRenderer;
    settings?: Record<string, unknown>;
}

/** A content model the seed creates once; a rerun finds it and skips it. */
interface SeedModel {
    modelId: string;
    name: string;
    apiName: string;
    fields: ContentModelField[];
}

interface ModelListing {
    models: ModelRef[];
}

interface ContentModelState {
    layout: string[][];
    fields: ContentModelField[];
}

interface BuildLanguageError {
    message: string;
}

interface BuildLanguageStatus {
    language: string;
    builtAt: string | null;
    error: BuildLanguageError | null;
}

interface BuildStatus {
    building: boolean;
    languages: BuildLanguageStatus[];
    nodeIssues: unknown;
}

const textField = (fieldId: string, label: string): ContentModelField => ({
    id: fieldId,
    fieldId,
    type: "text",
    label,
    renderer: { name: "text-input" }
});

const THROWAWAY_FIELDS = [
    textField("title", "Title"),
    textField("slug", "Slug"),
    textField("region", "Region")
];

const THROWAWAY_MODEL: SeedModel = {
    modelId: THROWAWAY_MODEL_ID,
    name: "Seed 7c throwaway",
    apiName: THROWAWAY_API_NAME,
    fields: THROWAWAY_FIELDS
};

const DATED_MODEL: SeedModel = {
    modelId: "seed7cDated",
    name: "Seed 7c dated",
    apiName: "SeedDated",
    fields: [
        textField("title", "Title"),
        textField("slug", "Slug"),
        {
            id: "releasedOn",
            fieldId: "releasedOn",
            type: "datetime",
            label: "Released on",
            renderer: { name: "date-time-input" },
            settings: { type: "date" }
        }
    ]
};

const listNode = (
    id: string,
    type: string,
    title: string | undefined,
    data: Record<string, unknown>,
    expandPlacement: string
): NavigationMenuNodeInput => ({
    id,
    type,
    ...(title ? { title } : {}),
    data,
    extensions: {},
    expandPlacement,
    children: []
});

const plainNode = (
    id: string,
    type: string,
    title: string,
    data: Record<string, unknown>
): NavigationMenuNodeInput => ({ id, type, title, data, extensions: {}, children: [] });

const findNavigationModel = async (): Promise<ModelRef | undefined> => {
    const dataResponse = await nestedOperation(
        "describeNodeType cmsModel",
        "navigationMenus",
        /* GraphQL */ `
            query SeedDescribeCmsModel {
                navigationMenus {
                    describeNodeType(type: "cmsModel") {
                        data
                        error {
                            code
                            message
                        }
                    }
                }
            }
        `
    );
    const data = dataResponse as ModelListing;
    return data.models.find(model => model.modelId === "code-article") ?? data.models[0];
};

const findEntry = async (modelId: string): Promise<ListedEntry | undefined> => {
    const modelsResponse = await cmsOperation(
        "listContentModels",
        /* GraphQL */ `
            query SeedListModels {
                listContentModels {
                    data {
                        modelId
                        singularApiName
                        pluralApiName
                    }
                    error {
                        message
                    }
                }
            }
        `
    );
    const models = modelsResponse as ListedModel[];
    const model = models.find(item => item.modelId === modelId);
    if (!model) {
        return undefined;
    }
    const entriesResponse = await cmsOperation(
        `list ${model.pluralApiName}`,
        /* GraphQL */ `
            query SeedListEntries {
                list${model.pluralApiName}(limit: 1) {
                    data {
                        id
                        entryId
                    }
                    error {
                        message
                    }
                }
            }
        `
    );
    const entries = entriesResponse as ListedEntry[];
    return entries[0];
};

const findPage = async (): Promise<ListedPage | undefined> => {
    const pagesResponse = await nestedOperation(
        "listPages",
        "websiteBuilder",
        /* GraphQL */ `
            query SeedListPages {
                websiteBuilder {
                    listPages(limit: 50) {
                        data {
                            entryId
                            status
                        }
                        error {
                            message
                        }
                    }
                }
            }
        `
    );
    const pages = pagesResponse as ListedPage[];
    return pages.find(page => page.status === "published") ?? pages[0];
};

/**
 * The throwaway model: created with a `region` field, two published entries, then (after the
 * menu filtering on `region` built) updated without that field.
 */
const CREATE_MODEL = /* GraphQL */ `
    mutation SeedCreateModel($data: CmsContentModelCreateInput!) {
        createContentModel(data: $data) {
            data {
                modelId
            }
            error {
                message
                code
                data
            }
        }
    }
`;

const UPDATE_MODEL = /* GraphQL */ `
    mutation SeedUpdateModel($modelId: ID!, $data: CmsContentModelUpdateInput!) {
        updateContentModel(modelId: $modelId, data: $data) {
            data {
                modelId
            }
            error {
                message
                code
                data
            }
        }
    }
`;

const createSeedModel = async (model: SeedModel): Promise<boolean> => {
    const existing = await post(
        cmsUrl,
        /* GraphQL */ `
            query SeedHasModel($modelId: ID!) {
                getContentModel(modelId: $modelId) {
                    data {
                        modelId
                    }
                }
            }
        `,
        { modelId: model.modelId }
    ).catch(() => undefined);
    if (existing?.getContentModel?.data) {
        console.log(`skipped   model "${model.modelId}" exists already`);
        return false;
    }
    const groupsResponse = await cmsOperation(
        "listContentModelGroups",
        /* GraphQL */ `
            query SeedListGroups {
                listContentModelGroups {
                    data {
                        id
                        slug
                    }
                    error {
                        message
                    }
                }
            }
        `
    );
    const groups = groupsResponse as ContentModelGroup[];
    const group = groups.find(item => item.slug === "ungrouped") ?? groups[0];
    if (!group) {
        console.log(`skipped   model ${model.modelId}: dev has no content model group`);
        return false;
    }
    await cmsOperation("createContentModel", CREATE_MODEL, {
        data: {
            name: model.name,
            modelId: model.modelId,
            singularApiName: model.apiName,
            pluralApiName: `${model.apiName}s`,
            group: group.id,
            titleFieldId: "title",
            fields: model.fields,
            layout: model.fields.map(field => [field.id])
        }
    });
    const fieldIds = model.fields.map(field => field.fieldId).join(", ");
    console.log(`created   model ${model.modelId} (fields ${fieldIds})`);
    return true;
};

/** The entry's values and, for an entry in a folder, the folder id. */
interface SeedEntry {
    values: Record<string, string>;
    folderId?: string;
}

const createPublishedEntry = async (
    model: SeedModel,
    entry: SeedEntry,
    attempt = 0
): Promise<void> => {
    const apiName = model.apiName;
    const data = entry.folderId
        ? { values: entry.values, wbyAco_location: { folderId: entry.folderId } }
        : { values: entry.values };
    try {
        const createdResponse = await cmsOperation(
            `create ${apiName}`,
            /* GraphQL */ `
                mutation SeedCreateEntry($data: ${apiName}Input!) {
                    create${apiName}(data: $data) {
                        data {
                            id
                        }
                        error {
                            message
                            code
                        }
                    }
                }
            `,
            { data }
        );
        const created = createdResponse as ListedEntry;
        await cmsOperation(
            `publish ${apiName}`,
            /* GraphQL */ `
                mutation SeedPublishEntry($revision: ID!) {
                    publish${apiName}(revision: $revision) {
                        data {
                            id
                        }
                        error {
                            message
                            code
                        }
                    }
                }
            `,
            { revision: created.id }
        );
        console.log(`entry     ${entry.values.slug} published`);
    } catch (error) {
        // The entry API of a new model appears after the schema refreshes.
        if (attempt >= 5) {
            throw error;
        }
        await sleep(3000);
        return createPublishedEntry(model, entry, attempt + 1);
    }
};

const removeRegionField = async (): Promise<void> => {
    const fields = THROWAWAY_FIELDS.filter(field => field.fieldId !== "region");
    const state: ContentModelState = {
        fields,
        layout: fields.map(field => [field.id])
    };
    await cmsOperation("updateContentModel", UPDATE_MODEL, {
        modelId: THROWAWAY_MODEL_ID,
        data: { ...state, titleFieldId: "title" }
    });
    console.log(`updated   ${THROWAWAY_MODEL_ID}: field "region" removed`);
};

const GET_STATUS = /* GraphQL */ `
    query SeedBuildStatus($menuId: ID!) {
        navigationMenus {
            getMenuBuildStatus(menuId: $menuId) {
                data {
                    building
                    languages {
                        language
                        builtAt
                        error {
                            message
                        }
                    }
                    nodeIssues
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

const REBUILD_MENU = /* GraphQL */ `
    mutation SeedRebuildMenu($menuId: ID!) {
        navigationMenus {
            rebuildMenu(menuId: $menuId) {
                data
                error {
                    code
                    message
                }
            }
        }
    }
`;

const waitForBuild = async (menuId: string): Promise<BuildStatus> => {
    let status: BuildStatus | undefined;
    for (let attempt = 0; attempt < 40; attempt++) {
        await sleep(3000);
        status = (await nestedOperation(
            `getMenuBuildStatus ${menuId}`,
            "navigationMenus",
            GET_STATUS,
            { menuId }
        )) as BuildStatus;
        if (!status.building && status.languages.every(item => item.builtAt || item.error)) {
            return status;
        }
    }
    return fail(`The build of ${menuId} did not finish in time.`);
};

const seedEditorLists = async (prefix: string): Promise<void> => {
    // 7. List nodes and the three single-target nodes, ids resolved at run time.
    const model = await findNavigationModel();
    const entry = model ? await findEntry(model.modelId) : undefined;
    const page = await findPage();
    const tree: NavigationMenuNodeInput[] = [
        listNode(
            "node-pages-list",
            "wbPageList",
            "Pages by path",
            { where: { path_startsWith: "/" }, limit: 5 },
            "children"
        )
    ];
    if (model) {
        tree.push(
            listNode(
                "node-entries-list",
                "cmsEntryList",
                undefined,
                { modelId: model.modelId, limit: 5 },
                "inline"
            ),
            plainNode("node-model", "cmsModel", `${model.name} model`, { modelId: model.modelId })
        );
        if (entry) {
            tree.push(
                plainNode("node-entry", "cmsEntry", "One entry", {
                    modelId: model.modelId,
                    entryId: entry.entryId
                })
            );
        } else {
            console.log(`skipped   cmsEntry: model "${model.modelId}" has no entries on dev`);
        }
    } else {
        console.log("skipped   cmsEntryList, cmsEntry, cmsModel: dev lists no navigation model");
    }
    if (page) {
        tree.push(
            plainNode("node-page", "wbPage", "One page", {
                entryId: page.entryId,
                rootEntryId: page.entryId
            })
        );
    } else {
        console.log("skipped   wbPage: dev has no pages");
    }
    const lists = await createMenu({
        title: `${prefix} List nodes`,
        slug: `${prefix}-list-nodes`,
        language: EDITOR_LANGUAGE,
        tree
    });
    await publishMenu(lists);

    // 8. The invalid CMS list: filter on a field of a throwaway model, then remove the field.
    if (!(await createSeedModel(THROWAWAY_MODEL))) {
        return;
    }
    await createPublishedEntry(THROWAWAY_MODEL, {
        values: { title: "North one", slug: "north-one", region: "north" }
    });
    await createPublishedEntry(THROWAWAY_MODEL, {
        values: { title: "South one", slug: "south-one", region: "south" }
    });
    const invalid = await createMenu({
        title: `${prefix} Invalid list`,
        slug: `${prefix}-invalid`,
        language: EDITOR_LANGUAGE,
        tree: [
            listNode(
                "node-invalid-list",
                "cmsEntryList",
                "Entries by region",
                { modelId: THROWAWAY_MODEL_ID, where: { region: "north" }, limit: 5 },
                "inline"
            )
        ]
    });
    const published = await publishMenu(invalid);
    await waitForBuild(published.menu.menuId);
    await removeRegionField();
    unwrap(
        `rebuildMenu ${published.menu.menuId}`,
        await request(REBUILD_MENU, { menuId: published.menu.menuId })
    );
    const status = await waitForBuild(published.menu.menuId);
    console.log(
        `invalid   menuId=${published.menu.menuId} nodeIssues=${JSON.stringify(status.nodeIssues)}`
    );
};

const CREATE_FOLDER = /* GraphQL */ `
    mutation SeedCreateFolder($data: FolderCreateInput!) {
        aco {
            createFolder(data: $data) {
                data {
                    id
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

interface CreatedFolder {
    id: string;
}

const createFolder = async (
    title: string,
    slug: string,
    parentId: string | null
): Promise<CreatedFolder> => {
    const folderResponse = await nestedOperation(`createFolder ${slug}`, "aco", CREATE_FOLDER, {
        data: { title, slug, type: `cms:${DATED_MODEL.modelId}`, parentId }
    });
    const folder = folderResponse as CreatedFolder;
    console.log(`folder    ${title}  id=${folder.id}`);
    return folder;
};

/** Released-on dates of the dated entries: seven in a row, then one apart. */
const DATED_DAYS = ["10", "11", "12", "13", "14", "15", "16", "20"];

const seedListExtra = async (prefix: string): Promise<void> => {
    // 9. A list with more than five rows ("Show all"), dated entries ("on or before"), nested
    // folders (path labels), a language copy (the copy note) and a second revision (read-only).
    if (await createSeedModel(DATED_MODEL)) {
        const parent = await createFolder("Seed parent", "seed-parent", null);
        const child = await createFolder("Seed child", "seed-child", parent.id);
        for (const [index, day] of DATED_DAYS.entries()) {
            await createPublishedEntry(DATED_MODEL, {
                values: {
                    title: `Dated ${day}`,
                    slug: `dated-${day}`,
                    releasedOn: `2026-01-${day}`
                },
                folderId: index === 0 ? child.id : undefined
            });
        }
    }
    const extra = await createMenu({
        title: `${prefix} List extra`,
        slug: `${prefix}-list-extra`,
        language: EDITOR_LANGUAGE,
        tree: [
            listNode(
                "node-dated-list",
                "cmsEntryList",
                "Dated entries",
                { modelId: DATED_MODEL.modelId, limit: 10 },
                "children"
            )
        ]
    });
    const published = await publishMenu(extra);
    await waitForBuild(published.menu.menuId);
    await createCopy(published.menu.menuId, "de-de");
    unwrap(
        `updateMenu ${published.menu.menuId}`,
        await request(UPDATE_MENU, {
            input: {
                menuId: published.menu.menuId,
                token: published.token,
                title: `${prefix} List extra (edited)`
            }
        })
    );
    console.log(`edited    menuId=${published.menu.menuId} (a second revision)`);
};

const GET_SETTINGS = /* GraphQL */ `
    query SeedGetSettings {
        navigationMenus {
            getSettings {
                data {
                    settings {
                        global
                        languages
                    }
                    hash
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

const UPDATE_SETTINGS = /* GraphQL */ `
    mutation SeedUpdateSettings($input: NavigationSettingsUpdateInput!) {
        navigationMenus {
            updateSettings(input: $input) {
                data {
                    hash
                    warnings {
                        level
                        key
                        message
                    }
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

interface SettingsState {
    settings: {
        global: Record<string, unknown>;
        languages: Record<string, Record<string, unknown>>;
    };
    hash: string;
}

interface SettingsWarning {
    level: string;
    key: string;
    message: string;
}

interface SettingsUpdated {
    hash: string;
    warnings: SettingsWarning[];
}

const SEED_LANGUAGE = "de";

/** The keys of `wanted` the level does not hold yet: a rerun never overwrites a value. */
const missingKeys = (
    current: Record<string, unknown>,
    wanted: Record<string, unknown>
): Record<string, unknown> =>
    Object.fromEntries(Object.entries(wanted).filter(([key]) => !Object.hasOwn(current, key)));

/**
 * Site-wide and German settings, merged into the stored maps (`updateSettings` replaces a whole
 * level, so the script sends the existing keys along and adds only what is missing).
 */
const seedSettings = async (modelId: string | undefined): Promise<void> => {
    const stateResponse = await nestedOperation("getSettings", "navigationMenus", GET_SETTINGS);
    const state = stateResponse as SettingsState;
    const { global, languages } = state.settings;
    const germanCurrent = Object.hasOwn(languages, SEED_LANGUAGE) ? languages[SEED_LANGUAGE] : {};

    const globalWanted: Record<string, unknown> = { baseUrl: "https://seed7d.example.com" };
    const germanWanted: Record<string, unknown> = { trailingSlash: "add" };
    if (modelId) {
        globalWanted[`cms.models.${modelId}.entryUrlTemplate`] = "/seed7d/{entry.entryId}";
        germanWanted["cms.entryUrlTemplate"] = "/seed7d-de/{modelId}/{entry.entryId}";
    } else {
        console.log("skipped   CMS entry templates: dev lists no navigation model");
    }

    const globalAdded = missingKeys(global, globalWanted);
    const germanAdded = missingKeys(germanCurrent, germanWanted);
    if (Object.keys(globalAdded).length === 0 && Object.keys(germanAdded).length === 0) {
        console.log("skipped   settings: the seed keys exist already");
        return;
    }
    const input: Record<string, unknown> = { hash: state.hash };
    if (Object.keys(globalAdded).length > 0) {
        input.global = { ...global, ...globalAdded };
    }
    if (Object.keys(germanAdded).length > 0) {
        input.languages = { [SEED_LANGUAGE]: { ...germanCurrent, ...germanAdded } };
    }
    const updatedResponse = await nestedOperation(
        "updateSettings",
        "navigationMenus",
        UPDATE_SETTINGS,
        {
            input
        }
    );
    const updated = updatedResponse as SettingsUpdated;
    console.log(
        `settings  site-wide: ${Object.keys(globalAdded).join(", ") || "-"}; ` +
            `${SEED_LANGUAGE}: ${Object.keys(germanAdded).join(", ") || "-"}`
    );
    for (const warning of updated.warnings) {
        console.log(`warning   ${warning.level} ${warning.key}: ${warning.message}`);
    }
};

/** A menu with menu-level settings and a `cmsEntry` node with a URL template override. */
const seedSettingsMenu = async (prefix: string): Promise<void> => {
    const model = await findNavigationModel();
    await seedSettings(model?.modelId);
    const entry = model ? await findEntry(model.modelId) : undefined;
    const tree: NavigationMenuNodeInput[] = [externalNode("node-settings-home", "Home", "/")];
    if (model && entry) {
        tree.push({
            ...plainNode("node-settings-entry", "cmsEntry", "Entry with override", {
                modelId: model.modelId,
                entryId: entry.entryId
            }),
            overrides: { entryUrlTemplate: "/seed7d-node/{entry.entryId}" }
        });
    } else {
        console.log("skipped   cmsEntry override: dev has no entry in a navigation model");
    }
    const created = await createMenu({
        title: `${prefix} Settings`,
        slug: `${prefix}-settings`,
        language: EDITOR_LANGUAGE,
        tree
    });
    const updated = unwrap(
        `updateMenu ${created.menu.menuId} settings`,
        await request(UPDATE_MENU, {
            input: {
                menuId: created.menu.menuId,
                token: created.token,
                settings: { baseUrl: "https://menu.seed7d.example.com" }
            }
        })
    );
    await publishMenu(updated);
    console.log(`settings  menu ${created.menu.menuId}: baseUrl`);
};

const main = async (): Promise<void> => {
    const { prefix, listModelId, listField } = readOptions();
    console.log(`Prefix: ${prefix}`);

    // 1. A root with two language copies.
    const root = await createMenu({
        title: `${prefix} Root with copies`,
        slug: `${prefix}-root`,
        language: ROOT_LANGUAGE,
        tree: [
            externalNode("node-home", "Home", "/"),
            externalNode("node-about", "About", "/about")
        ]
    });
    for (const language of COPY_LANGUAGES) {
        await createCopy(root.menu.menuId, language);
    }

    // 2. A published menu with unpublished changes (changesPending): publish, then save a draft.
    const pending = await createMenu({
        title: `${prefix} Changes pending`,
        slug: `${prefix}-pending`,
        language: ROOT_LANGUAGE,
        tree: [externalNode("node-home", "Home", "/")]
    });
    const pendingPublished = await publishMenu(pending);
    unwrap(
        `updateMenu ${pending.menu.menuId}`,
        await request(UPDATE_MENU, {
            input: {
                menuId: pending.menu.menuId,
                token: pendingPublished.token,
                title: `${prefix} Changes pending (edited)`
            }
        })
    );
    console.log(
        `edited    menuId=${pending.menu.menuId} (draft newer than the published revision)`
    );

    // 3. A languageless menu.
    await createMenu({
        title: `${prefix} Languageless`,
        slug: `${prefix}-languageless`,
        tree: [externalNode("node-home", "Home", "/")]
    });

    // 4. A plain draft.
    await createMenu({
        title: `${prefix} Plain draft`,
        slug: `${prefix}-draft`,
        language: ROOT_LANGUAGE,
        tree: []
    });

    // 5. Optional: a published menu holding an entry list over a field of a CMS model. The API
    // rejects an invalid query on save, so the list turns "Needs attention" (queryInvalid) only
    // after you remove that field from the model in the Admin and the menu rebuilds.
    if (listModelId && listField) {
        const listNode: NavigationMenuNodeInput = {
            id: "node-entries",
            type: "cmsEntryList",
            title: "Entries",
            data: { modelId: listModelId, where: { [listField]: "seed" } },
            extensions: {},
            children: []
        };
        const list = await createMenu({
            title: `${prefix} Entry list`,
            slug: `${prefix}-entry-list`,
            language: ROOT_LANGUAGE,
            tree: [listNode]
        });
        await publishMenu(list);
        console.log(
            `Remove the field "${listField}" from model "${listModelId}" to turn this menu ` +
                `into "Needs attention".`
        );
    }

    // 6. The menu editor: groups four levels deep, external links, a hidden node, a collapsed
    // group with three children, and an en -> de copy (its nodes are synced to the source by
    // sourceNodeId, so moving one asks for confirmation).
    const editorHidden = externalNode("node-editor-hidden", "Hidden link", "/internal");
    editorHidden.hidden = true;
    const editor = await createMenu({
        title: `${prefix} Editor tree`,
        slug: `${prefix}-editor-tree`,
        language: ROOT_LANGUAGE,
        tree: [
            groupNode("node-editor-products", "Products & services", [
                groupNode("node-editor-automation", "Automation", [
                    groupNode("node-editor-featured", "Featured", [
                        externalNode("node-editor-plc", "PLC Series 1500", "/products/plc-1500")
                    ])
                ]),
                editorHidden
            ]),
            groupNode("node-editor-company", "Company", [
                externalNode("node-editor-about", "About us", "/about"),
                externalNode("node-editor-careers", "Careers", "/careers"),
                externalNode("node-editor-contact", "Contact", "/contact")
            ]),
            externalNode("node-editor-home", "Home", "/"),
            // An unregistered node type with children: the API keeps unknown parts untouched.
            {
                id: "node-editor-legacy",
                type: "legacyWidget",
                title: "Store locator",
                data: {},
                extensions: {},
                children: [
                    externalNode("node-editor-legacy-1", "Find a store", "/stores"),
                    externalNode("node-editor-legacy-2", "Opening hours", "/hours"),
                    externalNode("node-editor-legacy-3", "Store events", "/events")
                ]
            }
        ]
    });
    await publishMenu(editor);
    await createCopy(editor.menu.menuId, "de");

    await seedEditorLists(prefix);
    await seedListExtra(prefix);
    await seedSettingsMenu(prefix);

    console.log("Done. Delete by prefix in the list: copies before roots.");
};

main().catch((error: Error) => fail(error.stack ?? error.message));
