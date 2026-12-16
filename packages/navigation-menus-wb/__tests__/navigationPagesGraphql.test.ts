import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { GetPublishedEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { ListPagesUseCase } from "@webiny/api-website-builder/features/pages/ListPages/index.js";
import { CreatePageUseCase } from "@webiny/api-website-builder/features/pages/CreatePage/index.js";
import { CreatePageRevisionFromUseCase } from "@webiny/api-website-builder/features/pages/CreatePageRevisionFrom/index.js";
import { UpdatePageUseCase } from "@webiny/api-website-builder/features/pages/UpdatePage/index.js";
import { PublishPageUseCase } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { UnpublishPageUseCase } from "@webiny/api-website-builder/features/pages/UnpublishPage/index.js";
import { useHandler } from "./helpers/useHandler.js";

let latestReads = 0;
let publishedReads = 0;

class CountingListPages implements ListPagesUseCase.Interface {
    constructor(private readonly decoratee: ListPagesUseCase.Interface) {}

    execute: ListPagesUseCase.Interface["execute"] = params => {
        latestReads++;
        return this.decoratee.execute(params);
    };
}

class CountingGetPublishedEntriesByIds implements GetPublishedEntriesByIdsRepository.Interface {
    constructor(private readonly decoratee: GetPublishedEntriesByIdsRepository.Interface) {}

    execute: GetPublishedEntriesByIdsRepository.Interface["execute"] = (model, ids) => {
        publishedReads++;
        return this.decoratee.execute(model, ids);
    };
}

const CountingListPagesDecorator = createDecorator({
    abstraction: ListPagesUseCase,
    decorator: CountingListPages,
    dependencies: []
});

const CountingPublishedDecorator = createDecorator({
    abstraction: GetPublishedEntriesByIdsRepository,
    decorator: CountingGetPublishedEntriesByIds,
    dependencies: []
});

const SEARCH_PAGES = /* GraphQL */ `
    query SearchPages($search: String, $language: String, $limit: Int) {
        navigationMenusWb {
            searchPages(search: $search, language: $language, limit: $limit) {
                data {
                    entryId
                    rootEntryId
                    title
                    path
                    language
                    isDraft
                    languageMismatch
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

const GET_PAGES = /* GraphQL */ `
    query GetPages($entryIds: [String!]!, $language: String) {
        navigationMenusWb {
            getPagesByEntryIds(entryIds: $entryIds, language: $language) {
                data {
                    entryId
                    rootEntryId
                    title
                    path
                    language
                    isDraft
                    languageMismatch
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

interface NavigationPageResult {
    entryId: string;
    rootEntryId: string;
    title: string;
    path: string | null;
    language: string | null;
    isDraft: boolean;
    languageMismatch: boolean;
}

interface PagesError {
    code: string;
    message: string;
}

interface PagesEnvelope {
    data: NavigationPageResult[] | null;
    error: PagesError | null;
}

interface PagesGraphqlBody {
    data: {
        navigationMenusWb: {
            searchPages: PagesEnvelope;
            getPagesByEntryIds: PagesEnvelope;
        };
    };
}

interface CreatedPage {
    id: string;
    entryId: string;
}

interface HandlerOptions {
    identity?: IdentityData;
    permissions?: SecurityPermission[];
}

const IDENTITY_A: IdentityData = { id: "identity-a", type: "admin", displayName: "User A" };
const IDENTITY_B: IdentityData = { id: "identity-b", type: "admin", displayName: "User B" };

const counting = (container: Container) => {
    container.registerDecorator(CountingListPagesDecorator);
    container.registerDecorator(CountingPublishedDecorator);
};

const createHandler = (options: HandlerOptions = {}) => {
    return useHandler({
        identity: options.identity ?? IDENTITY_A,
        permissions: options.permissions,
        legacyPlugins: [counting]
    });
};

const searchPages = async (
    variables: Record<string, unknown>,
    options: HandlerOptions = {}
): Promise<PagesEnvelope> => {
    const [body] = await createHandler(options).invoke({
        body: { query: SEARCH_PAGES, variables }
    });
    const response = body as PagesGraphqlBody;
    return response.data.navigationMenusWb.searchPages;
};

const getPages = async (
    variables: Record<string, unknown>,
    options: HandlerOptions = {}
): Promise<PagesEnvelope> => {
    const [body] = await createHandler(options).invoke({
        body: { query: GET_PAGES, variables }
    });
    const response = body as PagesGraphqlBody;
    return response.data.navigationMenusWb.getPagesByEntryIds;
};

const byEntryId = (pages: NavigationPageResult[] | null) => {
    const map = new Map<string, NavigationPageResult>();
    for (const page of pages ?? []) {
        map.set(page.entryId, page);
    }
    return map;
};

describe("navigationMenusWb pages GraphQL", () => {
    let context: ApiCoreContext;
    /** en, published. */
    let home: CreatedPage;
    /** en, published "About", then a draft revision "Company" at "/company". */
    let about: CreatedPage;
    /** en, never published. */
    let draft: CreatedPage;
    /** de, published. */
    let german: CreatedPage;

    const createPage = async (title: string, path: string, language: string) => {
        const result = await context.container.resolve(CreatePageUseCase).execute({
            properties: { title, path, language },
            metadata: {},
            bindings: {},
            elements: [],
            location: { folderId: "root" }
        });
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const publish = async (id: string) => {
        const result = await context.container.resolve(PublishPageUseCase).execute({ id });
        if (result.isFail()) {
            throw result.error;
        }
    };

    beforeEach(async () => {
        context = await useHandler({ identity: IDENTITY_A }).handler();

        home = await createPage("Home", "/home", "en");
        await publish(home.id);

        about = await createPage("About", "/about", "en");
        await publish(about.id);
        const revision = await context.container
            .resolve(CreatePageRevisionFromUseCase)
            .execute({ id: about.id });
        if (revision.isFail()) {
            throw revision.error;
        }
        const updated = await context.container
            .resolve(UpdatePageUseCase)
            .execute(revision.value.id, {
                properties: { ...revision.value.properties, title: "Company", path: "/company" }
            });
        if (updated.isFail()) {
            throw updated.error;
        }

        draft = await createPage("Coming soon", "/coming-soon", "en");

        german = await createPage("Startseite", "/de/home", "de");
        await publish(german.id);

        latestReads = 0;
        publishedReads = 0;
    });

    it("searches the pages of one language with their published titles", async () => {
        const response = await searchPages({ language: "en" });

        expect(response.error).toBeNull();
        const pages = byEntryId(response.data);
        expect([...pages.keys()].sort()).toEqual(
            [home.entryId, about.entryId, draft.entryId].sort()
        );
        expect(pages.get(home.entryId)).toEqual({
            entryId: home.entryId,
            rootEntryId: home.entryId,
            title: "Home",
            path: "/home",
            language: "en",
            isDraft: false,
            languageMismatch: false
        });
        expect(pages.get(about.entryId)).toMatchObject({
            title: "About",
            path: "/about",
            isDraft: false
        });
        expect(pages.get(draft.entryId)).toMatchObject({
            title: "Coming soon",
            path: "/coming-soon",
            isDraft: true,
            languageMismatch: false
        });
    });

    it("makes one latest read and one published read per search", async () => {
        await searchPages({ language: "en" });

        expect(latestReads).toBe(1);
        expect(publishedReads).toBe(1);
    });

    it("searches every language without a language", async () => {
        const response = await searchPages({});

        expect(response.error).toBeNull();
        const pages = byEntryId(response.data);
        expect([...pages.keys()].sort()).toEqual(
            [home.entryId, about.entryId, draft.entryId, german.entryId].sort()
        );
        expect(pages.get(german.entryId)).toMatchObject({
            title: "Startseite",
            language: "de",
            languageMismatch: false
        });
    });

    it("searches by title text", async () => {
        const response = await searchPages({ search: "Home", language: "en" });

        expect(response.error).toBeNull();
        expect(response.data?.map(page => page.entryId)).toEqual([home.entryId]);
    });

    it("finds a page by its published title and by its latest title, once", async () => {
        const byPublished = await searchPages({ search: "About", language: "en" });
        const byLatest = await searchPages({ search: "Company", language: "en" });

        expect(byPublished.error).toBeNull();
        expect(byPublished.data).toEqual([
            expect.objectContaining({ entryId: about.entryId, title: "About", isDraft: false })
        ]);
        expect(byLatest.error).toBeNull();
        expect(byLatest.data).toEqual([
            expect.objectContaining({ entryId: about.entryId, title: "About", isDraft: false })
        ]);
    });

    it("lists a page matched by both titles once", async () => {
        const response = await searchPages({ search: "Home", language: "en" });

        expect(response.error).toBeNull();
        expect(response.data?.map(page => page.entryId)).toEqual([home.entryId]);
    });

    it("lists latest-title hits first and caps the union at the limit", async () => {
        const team = await createPage("About the team", "/about-the-team", "en");

        const all = await searchPages({ search: "About", language: "en" });
        const capped = await searchPages({ search: "About", language: "en", limit: 1 });

        expect(all.error).toBeNull();
        expect(all.data?.map(page => page.entryId)).toEqual([team.entryId, about.entryId]);
        expect(capped.error).toBeNull();
        expect(capped.data?.map(page => page.entryId)).toEqual([team.entryId]);
    });

    it("makes two latest reads and one published read per title search", async () => {
        await searchPages({ search: "About", language: "en" });

        expect(latestReads).toBe(2);
        expect(publishedReads).toBe(1);
    });

    it("limits the search", async () => {
        const response = await searchPages({ limit: 2 });

        expect(response.data).toHaveLength(2);
    });

    it("reads pages by entry id and marks a page of another language", async () => {
        const response = await getPages({
            entryIds: [about.entryId, german.entryId, draft.entryId],
            language: "en"
        });

        expect(response.error).toBeNull();
        const pages = byEntryId(response.data);
        expect(pages.get(about.entryId)).toMatchObject({
            title: "About",
            isDraft: false,
            languageMismatch: false
        });
        expect(pages.get(german.entryId)).toMatchObject({
            title: "Startseite",
            language: "de",
            languageMismatch: true
        });
        expect(pages.get(draft.entryId)).toMatchObject({
            title: "Coming soon",
            isDraft: true
        });
        expect(latestReads).toBe(1);
        expect(publishedReads).toBe(1);
    });

    it("marks no mismatch when reading by entry id without a language", async () => {
        const response = await getPages({ entryIds: [german.entryId] });

        expect(response.data).toEqual([
            expect.objectContaining({ entryId: german.entryId, languageMismatch: false })
        ]);
    });

    it("shows a page published then unpublished as a draft with its latest title", async () => {
        const page = await createPage("Old news", "/old-news", "en");
        await publish(page.id);
        const revision = await context.container
            .resolve(CreatePageRevisionFromUseCase)
            .execute({ id: page.id });
        if (revision.isFail()) {
            throw revision.error;
        }
        const updated = await context.container
            .resolve(UpdatePageUseCase)
            .execute(revision.value.id, {
                properties: { ...revision.value.properties, title: "Old news (draft)" }
            });
        if (updated.isFail()) {
            throw updated.error;
        }
        const unpublished = await context.container
            .resolve(UnpublishPageUseCase)
            .execute({ id: page.id });
        if (unpublished.isFail()) {
            throw unpublished.error;
        }

        const response = await getPages({ entryIds: [page.entryId], language: "en" });

        expect(response.error).toBeNull();
        expect(response.data).toEqual([
            expect.objectContaining({
                entryId: page.entryId,
                title: "Old news (draft)",
                isDraft: true
            })
        ]);
    });

    it("refuses more than 50 entry ids without a read", async () => {
        const entryIds = Array.from({ length: 51 }, (_, index) => `page-${index}`);

        const response = await getPages({ entryIds, language: "en" });

        expect(response.data).toBeNull();
        expect(response.error?.code).toBe("NavigationMenusWb/Page/ValidationError");
        expect(latestReads).toBe(0);
        expect(publishedReads).toBe(0);
    });

    it("reads 50 entry ids", async () => {
        const entryIds = Array.from({ length: 49 }, (_, index) => `page-${index}`);
        entryIds.push(home.entryId);

        const response = await getPages({ entryIds });

        expect(response.error).toBeNull();
        expect(response.data?.map(page => page.entryId)).toEqual([home.entryId]);
    });

    it("reads nothing for no entry ids", async () => {
        const response = await getPages({ entryIds: [] });

        expect(response).toEqual({ data: [], error: null });
        expect(latestReads).toBe(0);
        expect(publishedReads).toBe(0);
    });

    it("refuses a caller without Website Builder page read", async () => {
        const options = { identity: IDENTITY_B, permissions: [{ name: "cms.*" }] };

        const search = await searchPages({ language: "en" }, options);
        const read = await getPages({ entryIds: [home.entryId] }, options);

        expect(search.data).toBeNull();
        expect(search.error?.code).toBe("WebsiteBuilder/Page/NotAuthorized");
        expect(read.data).toBeNull();
        expect(read.error?.code).toBe("WebsiteBuilder/Page/NotAuthorized");
        expect(publishedReads).toBe(0);
    });

    it("lists only the caller's own pages under own-records access", async () => {
        const contextB = await useHandler({ identity: IDENTITY_B }).handler();
        const created = await contextB.container.resolve(CreatePageUseCase).execute({
            properties: { title: "Mine", path: "/mine", language: "en" },
            metadata: {},
            bindings: {},
            elements: [],
            location: { folderId: "root" }
        });
        if (created.isFail()) {
            throw created.error;
        }
        const options = { identity: IDENTITY_B, permissions: [{ name: "wb.page", own: true }] };

        const search = await searchPages({ language: "en" }, options);
        const read = await getPages({ entryIds: [home.entryId, created.value.entryId] }, options);

        expect(search.error).toBeNull();
        expect(search.data?.map(page => page.entryId)).toEqual([created.value.entryId]);

        const byPublishedTitle = await searchPages({ search: "About", language: "en" }, options);

        expect(byPublishedTitle).toEqual({ data: [], error: null });
        expect(read.error).toBeNull();
        expect(read.data?.map(page => page.entryId)).toEqual([created.value.entryId]);
    });
});
