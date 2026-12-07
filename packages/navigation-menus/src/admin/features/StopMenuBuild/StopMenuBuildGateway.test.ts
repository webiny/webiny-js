import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import { StopMenuBuildGateway as GatewayAbstraction } from "./abstractions.js";
import { StopMenuBuildGateway } from "./StopMenuBuildGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: ReturnType<typeof vi.fn>): IFakeClient => {
    return { execute } as IFakeClient;
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(StopMenuBuildGateway);
    return container.resolve(GatewayAbstraction);
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute("menu-1");
    } catch (e) {
        return e;
    }
    return undefined;
};

describe("StopMenuBuildGateway", () => {
    it("sends stopMenuBuild with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { stopMenuBuild: { data: true, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("menu-1")).resolves.toEqual(true);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("stopMenuBuild(menuId: $menuId)");
        expect(params.variables).toEqual({ menuId: "menu-1" });
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                stopMenuBuild: {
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
