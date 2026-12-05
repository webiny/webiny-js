import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { NavigationMenuGatewayError } from "~/admin/domain/NavigationMenuGatewayError.js";
import { DeleteMenuGateway as GatewayAbstraction } from "./abstractions.js";
import { DeleteMenuGateway } from "./DeleteMenuGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: ReturnType<typeof vi.fn>): IFakeClient => {
    return { execute } as IFakeClient;
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(DeleteMenuGateway);
    return container.resolve(GatewayAbstraction);
};

const TRANSPORT_ERROR_CODE = "NavigationMenus/GatewayError";

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute("menu-1#0001");
    } catch (e) {
        return e;
    }
    return undefined;
};

describe("DeleteMenuGateway", () => {
    it("deletes the menu through the deleteMenu mutation", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { deleteMenu: { data: true, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("menu-1#0001")).resolves.toBeUndefined();

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("deleteMenu(menuId: $menuId)");
        expect(params.variables).toEqual({ menuId: "menu-1#0001" });
    });

    it("keeps the code and copyIds of NAVIGATION_MENU_HAS_COPIES", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                deleteMenu: {
                    data: null,
                    error: {
                        code: "NAVIGATION_MENU_HAS_COPIES",
                        message: "Menu has copies.",
                        data: { copyIds: ["c1"] }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        const gatewayError = error as NavigationMenuGatewayError;
        expect(gatewayError.code).toBe("NAVIGATION_MENU_HAS_COPIES");
        expect(gatewayError.message).toBe("Menu has copies.");
        expect(gatewayError.data).toEqual({ copyIds: ["c1"] });
    });

    it("throws the transport code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));
        const gateway = createGateway(createFakeClient(execute));

        const error = (await catchError(gateway)) as NavigationMenuGatewayError;

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        expect(error.code).toBe(TRANSPORT_ERROR_CODE);
        expect(error.message).toBe("Network down");
    });

    it("throws the transport code when the response has no data and no error", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { deleteMenu: { data: null, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = (await catchError(gateway)) as NavigationMenuGatewayError;

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        expect(error.code).toBe(TRANSPORT_ERROR_CODE);
    });
});
