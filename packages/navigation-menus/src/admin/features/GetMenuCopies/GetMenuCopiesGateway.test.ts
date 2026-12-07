import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import { GetMenuCopiesGateway as GatewayAbstraction } from "./abstractions.js";
import { GetMenuCopiesGateway } from "./GetMenuCopiesGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: ReturnType<typeof vi.fn>): IFakeClient => {
    return { execute } as IFakeClient;
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(GetMenuCopiesGateway);
    return container.resolve(GatewayAbstraction);
};

const copies: MenuCopiesData = {
    rootMenuId: "menu-1",
    copies: [
        { menuId: "menu-1", title: "Main", language: "en", status: "published", syncMode: null },
        { menuId: "copy-1", title: "Main de", language: "de", status: "draft", syncMode: "auto" }
    ]
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute("copy-1");
    } catch (e) {
        return e;
    }
    return undefined;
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

        const error = (await catchError(gateway)) as NavigationMenuGatewayError;

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/NotFound");
        expect(error.data).toEqual({ menuId: "menu-1" });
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
