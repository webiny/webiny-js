import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import type { MenuSummaryList } from "~/admin/domain/MenuSummary.js";
import { ListMenuSummariesGateway as GatewayAbstraction } from "./abstractions/index.js";
import { ListMenuSummariesGateway } from "./ListMenuSummariesGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(ListMenuSummariesGateway);
    return container.resolve(GatewayAbstraction);
};

const createSummary = (): MenuSummary => ({
    menuId: "menu-1#0001",
    title: "Main menu",
    language: "en-US",
    status: "draft",
    version: 3,
    savedOn: "2026-12-05T10:00:00.000Z",
    savedBy: { id: "user-1", displayName: "Jane", type: "admin" },
    modifiedBySync: false,
    groupId: "group-1",
    slug: "main",
    isRoot: true,
    rootMenuId: "menu-1#0001",
    copyCount: 1,
    syncMode: "auto",
    publishedRevisionId: "menu-1#0002",
    changesPending: true,
    slugConflict: false,
    duplicating: true,
    duplicate: { created: 1, total: 3, running: true },
    build: {
        building: false,
        builtAt: "2026-12-05T10:01:00.000Z",
        error: { message: "Build failed", at: "2026-12-05T10:02:00.000Z" },
        failedLanguages: 1,
        languages: 2
    },
    issues: { broken: 1, urlNotBuilt: 2, unknownType: 3, queryInvalid: 4 },
    translation: { nodes: 5, translated: 3, needsTranslation: 1, missingTranslation: 1 },
    syncError: { message: "Sync failed", at: "2026-12-05T10:03:00.000Z" },
    needsAttention: true
});

const expectGatewayError = async (
    gateway: GatewayAbstraction.Interface,
    code: string
): Promise<void> => {
    const error = await gateway.execute().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GatewayError);
    if (!(error instanceof GatewayError)) {
        throw error;
    }
    expect(error.code).toBe(code);
};

describe("ListMenuSummariesGateway", () => {
    it("maps a fully populated item", async () => {
        const data: MenuSummaryList = { items: [createSummary()], truncated: true };
        const client = createFakeClient(
            vi.fn().mockResolvedValue({
                navigationMenus: { listMenuSummaries: { data, error: null } }
            })
        );

        const result = await createGateway(client).execute();

        expect(result).toEqual(data);
    });

    it("selects the summary fields in the query", async () => {
        const client = createFakeClient(
            vi.fn().mockResolvedValue({
                navigationMenus: {
                    listMenuSummaries: { data: { items: [], truncated: false }, error: null }
                }
            })
        );

        await createGateway(client).execute();

        const request: MainGraphQLClient.Request = client.execute.mock.calls[0][0];
        const query = String(request.query).replace(/\s+/g, " ");
        for (const fragment of [
            "truncated",
            "duplicate { created total running }",
            "translation { nodes translated needsTranslation missingTranslation }",
            "syncError { message at }",
            "build { building builtAt error { message at } failedLanguages languages }",
            "issues { broken urlNotBuilt unknownType queryInvalid }",
            "savedBy { id displayName type }",
            "needsAttention"
        ]) {
            expect(query).toContain(fragment);
        }
    });

    it("uses the default code when data and error are both null", async () => {
        const client = createFakeClient(
            vi.fn().mockResolvedValue({
                navigationMenus: { listMenuSummaries: { data: null, error: null } }
            })
        );

        await expectGatewayError(createGateway(client), GatewayError.DEFAULT_CODE);
    });

    it("throws GatewayError when the navigationMenus key is missing", async () => {
        const client = createFakeClient(vi.fn().mockResolvedValue({}));

        await expectGatewayError(createGateway(client), GatewayError.DEFAULT_CODE);
    });

    it("sends the listMenuSummaries query and maps data", async () => {
        const data: MenuSummaryList = { items: [], truncated: false };
        const client = createFakeClient(
            vi.fn().mockResolvedValue({
                navigationMenus: { listMenuSummaries: { data, error: null } }
            })
        );

        const result = await createGateway(client).execute();

        expect(result).toEqual(data);
        expect(client.execute).toHaveBeenCalledTimes(1);
        const request: MainGraphQLClient.Request = client.execute.mock.calls[0][0];
        expect(String(request.query)).toContain("listMenuSummaries");
        expect(String(request.query)).toContain("running");
    });

    it("throws GatewayError carrying the envelope error", async () => {
        const client = createFakeClient(
            vi.fn().mockResolvedValue({
                navigationMenus: {
                    listMenuSummaries: {
                        data: null,
                        error: {
                            code: "NavigationMenus/Menu/NotAuthorized",
                            message: "Not authorized.",
                            data: { reason: "x" }
                        }
                    }
                }
            })
        );

        const error = await createGateway(client)
            .execute()
            .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(GatewayError);
        if (!(error instanceof GatewayError)) {
            throw error;
        }
        expect(error.code).toBe("NavigationMenus/Menu/NotAuthorized");
        expect(error.message).toBe("Not authorized.");
        expect(error.data).toEqual({ reason: "x" });
    });

    it("rethrows a transport error as GatewayError", async () => {
        const client = createFakeClient(vi.fn().mockRejectedValue(new Error("Network down")));

        const error = await createGateway(client)
            .execute()
            .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(GatewayError);
        if (!(error instanceof GatewayError)) {
            throw error;
        }
        expect(error.code).not.toBe("");
        expect(error.message).toBe("Network down");
    });
});
