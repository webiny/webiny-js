import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { ListNodeTypesGateway as GatewayAbstraction } from "./abstractions/index.js";
import { ListNodeTypesGateway } from "./ListNodeTypesGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(ListNodeTypesGateway);
    return container.resolve(GatewayAbstraction);
};

const types: NodeTypeInfo[] = [
    {
        type: "link",
        label: "Link",
        group: null,
        languageAware: false,
        expands: false,
        overridableSettings: []
    },
    {
        type: "list",
        label: "List",
        group: "Dynamic",
        languageAware: true,
        expands: true,
        overridableSettings: [{ overrideKey: "url", settingKey: "baseUrl" }]
    }
];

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

describe("ListNodeTypesGateway", () => {
    it("sends listNodeTypes with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { listNodeTypes: { data: types, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute()).resolves.toEqual(types);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("listNodeTypes");
        expect(params.query).toContain("overridableSettings {");
        expect(params.variables).toBeUndefined();
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                listNodeTypes: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotAuthorized",
                        message: "Refused.",
                        data: { menuId: "menu-1" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/NotAuthorized");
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
