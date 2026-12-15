import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationSettingsState } from "~/admin/domain/settings/NavigationSettingsState.js";
import { LoadNavigationSettingsGateway as GatewayAbstraction } from "./abstractions/index.js";
import { LoadNavigationSettingsGateway } from "./LoadNavigationSettingsGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createGateway = (execute: IFakeClient["execute"]): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, { execute });
    container.register(LoadNavigationSettingsGateway);
    return container.resolve(GatewayAbstraction);
};

const fields = [{ key: "baseUrl", label: "Base URL", group: "URLs", description: null }];

const state: NavigationSettingsState = {
    settings: {
        global: { baseUrl: "https://a.test" },
        languages: { de: { baseUrl: "https://b.test" } }
    },
    hash: "h1",
    fields
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute();
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("LoadNavigationSettingsGateway", () => {
    it("sends getSettings and listSettingsFields in one request and merges the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                getSettings: { data: { settings: state.settings, hash: "h1" }, error: null },
                listSettingsFields: { data: fields, error: null }
            }
        });
        const gateway = createGateway(execute);

        await expect(gateway.execute()).resolves.toEqual(state);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("getSettings");
        expect(params.query).toContain("listSettingsFields");
    });

    it("fails with the getSettings error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                getSettings: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotAuthorized",
                        message: "Not authorized!",
                        data: { a: 1 }
                    }
                },
                listSettingsFields: { data: fields, error: null }
            }
        });

        const error = await catchError(createGateway(execute));

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/NotAuthorized");
        expect(error.data).toEqual({ a: 1 });
    });

    it("fails with the listSettingsFields error", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                getSettings: { data: { settings: state.settings, hash: "h1" }, error: null },
                listSettingsFields: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotAuthorized",
                        message: "No.",
                        data: null
                    }
                }
            }
        });

        const error = await catchError(createGateway(execute));

        expect(error.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));

        const error = await catchError(createGateway(execute));

        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
