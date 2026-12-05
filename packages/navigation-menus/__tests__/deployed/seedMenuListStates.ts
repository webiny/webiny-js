/**
 * Seeds the navigation menu list states the public GraphQL API can reach, on a deployed
 * environment. Not a test (the runner only picks up `*.test.ts`) and not shipped (the package
 * builds `src` only). See README.md. Holds no URL, key or secret: both come from the environment.
 */

interface NavigationMenuNodeInput {
    id: string;
    type: string;
    title: string;
    data: Record<string, unknown>;
    extensions: Record<string, unknown>;
    hidden?: boolean;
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

interface GraphQLEnvelope {
    data?: Record<string, Record<string, Record<string, unknown>>>;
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

const apiUrl = process.env.WEBINY_API_URL;
const apiKey = process.env.WEBINY_API_KEY;
if (!apiUrl || !apiKey) {
    fail(
        "Set WEBINY_API_URL (the GraphQL endpoint of the deployed API) and WEBINY_API_KEY " +
            "(an API key with navigation menus full access) and run again."
    );
}

const request = async (query: string, variables: object): Promise<WriteResponse> => {
    const response = await fetch(apiUrl as string, {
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
    const envelope = (await response.json()) as GraphQLEnvelope;
    if (envelope.errors?.length || !envelope.data) {
        return fail(`GraphQL error: ${JSON.stringify(envelope.errors ?? envelope)}`);
    }
    const [operation] = Object.values(envelope.data.navigationMenus);
    return operation as unknown as WriteResponse;
};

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

    console.log("Done. Delete by prefix in the list: copies before roots.");
};

main().catch((error: Error) => fail(error.stack ?? error.message));
