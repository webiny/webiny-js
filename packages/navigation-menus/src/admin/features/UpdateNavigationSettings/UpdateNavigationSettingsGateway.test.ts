import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { UpdateNavigationSettingsResult } from "~/admin/domain/settings/UpdateNavigationSettingsResult.js";
import type { UpdateNavigationSettingsInput } from "./abstractions/index.js";
import { UpdateNavigationSettingsGateway as GatewayAbstraction } from "./abstractions/index.js";
import { UpdateNavigationSettingsGateway } from "./UpdateNavigationSettingsGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createGateway = (execute: IFakeClient["execute"]): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, { execute });
    container.register(UpdateNavigationSettingsGateway);
    return container.resolve(GatewayAbstraction);
};

const input: UpdateNavigationSettingsInput = {
    hash: "h1",
    global: { baseUrl: "https://a.test" },
    languages: { de: null }
};

const result: UpdateNavigationSettingsResult = {
    settings: { global: { baseUrl: "https://a.test" }, languages: {} },
    hash: "h2",
    warnings: [
        {
            level: "global",
            language: null,
            nodeId: null,
            key: "baseUrl",
            code: "W",
            message: "Careful."
        }
    ]
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute(input);
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

const failWith = (code: string, data: unknown): IFakeClient["execute"] => {
    return vi.fn().mockResolvedValue({
        navigationMenus: {
            updateSettings: { data: null, error: { code, message: "Failed.", data } }
        }
    });
};

describe("UpdateNavigationSettingsGateway", () => {
    it("sends updateSettings with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { updateSettings: { data: result, error: null } }
        });
        const gateway = createGateway(execute);

        await expect(gateway.execute(input)).resolves.toEqual(result);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("updateSettings(input: $input)");
        expect(params.variables).toEqual({ input });
    });

    it("keeps NavigationMenus/Settings/Stale", async () => {
        const error = await catchError(
            createGateway(failWith("NavigationMenus/Settings/Stale", null))
        );

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/Settings/Stale");
    });

    it("keeps NavigationMenus/Menu/ValidationError with its issues", async () => {
        const data = { issues: [{ path: "global.baseUrl", code: "X", message: "Bad" }] };
        const error = await catchError(
            createGateway(failWith("NavigationMenus/Menu/ValidationError", data))
        );

        expect(error.code).toBe("NavigationMenus/Menu/ValidationError");
        expect(error.data).toEqual(data);
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));

        const error = await catchError(createGateway(execute));

        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
    });
});
