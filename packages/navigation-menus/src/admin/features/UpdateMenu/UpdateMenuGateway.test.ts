import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { UpdateMenuInput } from "./abstractions/index.js";
import { UpdateMenuGateway as GatewayAbstraction } from "./abstractions/index.js";
import { UpdateMenuGateway } from "./UpdateMenuGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(UpdateMenuGateway);
    return container.resolve(GatewayAbstraction);
};

const token: MenuEditToken = {
    systemStamp: "stamp-1",
    savedOn: "2026-01-01T00:00:00.000Z",
    latestRevisionId: "menu-1#0001",
    publishedRevisionId: null
};

const updateInput: UpdateMenuInput = {
    menuId: "menu-1",
    token,
    tree: [{ id: "n1", type: "link", data: {}, extensions: {}, children: [] }]
};

const writeResult: MenuWriteResult = {
    menu: {
        id: "menu-1#0001",
        menuId: "menu-1",
        version: 1,
        status: "draft",
        locked: false,
        title: "Main",
        language: null,
        tree: [],
        settings: { baseUrl: "x" },
        savedOn: "2026-01-02T00:00:00.000Z",
        savedBy: null
    },
    token: { ...token, savedOn: "2026-01-02T00:00:00.000Z" },
    warnings: [],
    syncModeChanged: null
};

const { warnings: _warnings, ...apiData } = writeResult;

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute(updateInput);
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("UpdateMenuGateway", () => {
    it("sends updateMenu with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { updateMenu: { data: apiData, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute(updateInput)).resolves.toEqual(writeResult);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("updateMenu(input: $input)");
        expect(params.variables).toEqual({ input: updateInput });
        expect(Object.keys(params.variables.input).sort()).toEqual(["menuId", "token", "tree"]);
        expect(params.variables.input.token).toBe(token);
    });

    it("selects menu.settings and menu.title and maps a null warnings field to an empty list", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { updateMenu: { data: { ...apiData, warnings: null }, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        const result = await gateway.execute(updateInput);

        const query = execute.mock.calls[0][0].query as string;
        expect(query).toContain("settings");
        expect(query).toContain("title");
        expect(query).toContain("warnings {");
        expect(result.menu.settings).toEqual({ baseUrl: "x" });
        expect(result.warnings).toEqual([]);
    });

    it("maps warnings with language null", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                updateMenu: {
                    data: {
                        ...apiData,
                        warnings: [
                            { level: "menu", nodeId: null, key: "baseUrl", code: "C", message: "M" }
                        ]
                    },
                    error: null
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const result = await gateway.execute(updateInput);

        expect(result.warnings).toEqual([
            { level: "menu", language: null, nodeId: null, key: "baseUrl", code: "C", message: "M" }
        ]);
    });

    it("sends title and settings only when given", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { updateMenu: { data: apiData, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await gateway.execute({ menuId: "menu-1", token, tree: [], title: "New" });
        await gateway.execute({ menuId: "menu-1", token, tree: [], settings: { baseUrl: "y" } });

        expect(Object.keys(execute.mock.calls[0][0].variables.input).sort()).toEqual([
            "menuId",
            "title",
            "token",
            "tree"
        ]);
        expect(Object.keys(execute.mock.calls[1][0].variables.input).sort()).toEqual([
            "menuId",
            "settings",
            "token",
            "tree"
        ]);
    });

    it("keeps NavigationMenus/Menu/Stale with its cause", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                updateMenu: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/Stale",
                        message: "Menu is stale.",
                        data: { cause: "saved-elsewhere" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/Stale");
        expect(error.message).toBe("Menu is stale.");
        expect(error.data).toEqual({ cause: "saved-elsewhere" });
    });

    it("keeps NavigationMenus/Menu/ValidationError with its issues", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                updateMenu: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/ValidationError",
                        message: "Invalid menu.",
                        data: { issues: [{ nodeId: "n1", message: "Bad" }] }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/ValidationError");
        expect(error.data).toEqual({ issues: [{ nodeId: "n1", message: "Bad" }] });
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
