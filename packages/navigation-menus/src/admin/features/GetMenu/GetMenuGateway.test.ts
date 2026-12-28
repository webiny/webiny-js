import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import { GetMenuGateway as GatewayAbstraction } from "./abstractions/index.js";
import { GetMenuGateway } from "./GetMenuGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(GetMenuGateway);
    return container.resolve(GatewayAbstraction);
};

const details: MenuDetails = {
    menu: {
        id: "menu-1#0001",
        menuId: "menu-1",
        version: 1,
        status: "draft",
        locked: false,
        title: "Main",
        language: null,
        tree: [{ id: "n1", type: "link", data: {}, extensions: {}, children: [] }],
        settings: { baseUrl: "x" },
        savedOn: "2026-01-01T00:00:00.000Z",
        savedBy: null
    },
    group: {
        groupId: "g1",
        rootMenuId: "menu-1",
        slug: "main",
        duplicating: false,
        slugLocked: true
    },
    record: { menuId: "menu-1", groupId: "g1", source: null, syncMode: null },
    publishedRevisionId: null,
    token: {
        systemStamp: null,
        savedOn: "2026-01-01T00:00:00.000Z",
        latestRevisionId: "menu-1#0001",
        publishedRevisionId: null
    }
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute("menu-1", "latest");
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("GetMenuGateway", () => {
    it("sends getMenu with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { getMenu: { data: details, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("menu-1", "latest")).resolves.toEqual(details);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("getMenu(menuId: $menuId, revision: $revision)");
        expect(params.variables).toEqual({ menuId: "menu-1", revision: "latest" });
    });

    it("selects the menu, group, record and token fields", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { getMenu: { data: details, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await gateway.execute("menu-1", "latest");

        const query = execute.mock.calls[0][0].query as string;
        expect(query).toContain("savedBy {");
        expect(query).toContain("group {");
        expect(query).toContain("slugLocked");
        expect(query).toContain("record {");
        expect(query).toContain("publishedRevisionId");
        expect(query).toContain("systemStamp");
        expect(query).toContain("settings");
        expect(query).toContain("title");
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                getMenu: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotFound",
                        message: "No menu.",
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
