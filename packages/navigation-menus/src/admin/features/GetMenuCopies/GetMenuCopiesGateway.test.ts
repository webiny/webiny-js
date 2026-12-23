import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import { GetMenuCopiesGateway as GatewayAbstraction } from "./abstractions/index.js";
import { GetMenuCopiesGateway } from "./GetMenuCopiesGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(GetMenuCopiesGateway);
    return container.resolve(GatewayAbstraction);
};

const copies: MenuCopiesData = {
    rootMenuId: "menu-1",
    root: {
        menuId: "menu-1",
        title: "Main",
        language: "en",
        status: "published",
        changesPending: false
    },
    copies: [
        {
            menuId: "copy-1",
            title: "Main de",
            language: "de",
            status: "draft",
            syncMode: "publishWhenTranslated",
            sourceHasChanges: true,
            syncPending: false,
            syncRecommended: true,
            publishPending: false,
            changesPending: false,
            flags: { nodes: 5, translated: 3, needsTranslation: 1, missingTranslation: 1 },
            syncError: { message: "Sync failed.", at: "2026-01-01T00:00:00.000Z" }
        },
        {
            menuId: "copy-2",
            title: "Main",
            language: null,
            status: "draft",
            syncMode: "manual",
            sourceHasChanges: false,
            syncPending: false,
            syncRecommended: false,
            publishPending: false,
            changesPending: false,
            flags: { nodes: 0, translated: 0, needsTranslation: 0, missingTranslation: 0 },
            syncError: null
        }
    ]
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute("copy-1");
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("GetMenuCopiesGateway", () => {
    it("sends getMenuCopies with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { getMenuCopies: { data: copies, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("copy-1")).resolves.toEqual(copies);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("getMenuCopies(menuId: $menuId)");
        expect(params.variables).toEqual({ menuId: "copy-1" });
    });

    it("selects the root, the copy status fields and flags.translated", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { getMenuCopies: { data: copies, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        const data = await gateway.execute("copy-1");

        const query = execute.mock.calls[0][0].query as string;
        expect(query).toMatch(/root\s*{\s*menuId\s+title\s+language\s+status\s+changesPending\s*}/);
        for (const field of [
            "sourceHasChanges",
            "syncPending",
            "syncRecommended",
            "publishPending",
            "translated",
            "needsTranslation",
            "missingTranslation",
            "syncError"
        ]) {
            expect(query).toContain(field);
        }
        expect(data?.copies[1].language).toBeNull();
        expect(data?.copies[1].syncError).toBeNull();
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                getMenuCopies: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotFound",
                        message: "Refused.",
                        data: { menuId: "menu-1" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/NotFound");
        expect(error.data).toEqual({ menuId: "menu-1" });
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
