import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import type { MenuEditToken, MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import { PublishMenuGateway as GatewayAbstraction } from "./abstractions.js";
import { PublishMenuGateway } from "./PublishMenuGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: ReturnType<typeof vi.fn>): IFakeClient => {
    return { execute } as IFakeClient;
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(PublishMenuGateway);
    return container.resolve(GatewayAbstraction);
};

const token: MenuEditToken = {
    systemStamp: "stamp-1",
    savedOn: "2026-01-01T00:00:00.000Z",
    latestRevisionId: "menu-1#0001",
    publishedRevisionId: null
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
        savedOn: "2026-01-02T00:00:00.000Z",
        savedBy: null
    },
    token: { ...token, savedOn: "2026-01-02T00:00:00.000Z" },
    syncModeChanged: null
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute("menu-1#0001", token);
    } catch (e) {
        return e;
    }
    return undefined;
};

describe("PublishMenuGateway", () => {
    it("sends publishMenu with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { publishMenu: { data: writeResult, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("menu-1#0001", token)).resolves.toEqual(writeResult);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("publishMenu(revisionId: $revisionId, token: $token)");
        expect(params.variables).toEqual({ revisionId: "menu-1#0001", token });
        expect(params.variables.token).toBe(token);
    });

    it("keeps NavigationMenus/Menu/Stale with its cause", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                publishMenu: {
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

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        const gatewayError = error as NavigationMenuGatewayError;
        expect(gatewayError.code).toBe("NavigationMenus/Menu/Stale");
        expect(gatewayError.message).toBe("Menu is stale.");
        expect(gatewayError.data).toEqual({ cause: "saved-elsewhere" });
    });

    it("keeps NavigationMenus/Menu/ValidationError with its issues", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                publishMenu: {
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

        const error = (await catchError(gateway)) as NavigationMenuGatewayError;

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/ValidationError");
        expect(error.data).toEqual({ issues: [{ nodeId: "n1", message: "Bad" }] });
    });

    it("throws the transport code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));
        const gateway = createGateway(createFakeClient(execute));

        const error = (await catchError(gateway)) as NavigationMenuGatewayError;

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        expect(error.code).toBe(TRANSPORT_ERROR_CODE);
        expect(error.message).toBe("Network down");
    });
});
