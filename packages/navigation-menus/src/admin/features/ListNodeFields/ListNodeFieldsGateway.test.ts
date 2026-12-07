import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import { ListNodeFieldsGateway as GatewayAbstraction } from "./abstractions.js";
import { ListNodeFieldsGateway } from "./ListNodeFieldsGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: ReturnType<typeof vi.fn>): IFakeClient => {
    return { execute } as IFakeClient;
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(ListNodeFieldsGateway);
    return container.resolve(GatewayAbstraction);
};

const data: NodeFieldsData = {
    fields: [
        { fieldId: "a", type: "text", label: "A", translatable: true, required: false },
        { fieldId: "b", type: "number", label: "B", translatable: false, required: true, min: 1 }
    ],
    layout: [["b"], ["a"]]
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute();
    } catch (e) {
        return e;
    }
    return undefined;
};

describe("ListNodeFieldsGateway", () => {
    it("sends listNodeFields with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { listNodeFields: { data: data, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute()).resolves.toEqual(data);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("listNodeFields");
        expect(params.variables).toBeUndefined();
    });

    it("keeps the layout order", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { listNodeFields: { data, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        const result = await gateway.execute();

        expect(result.layout).toEqual([["b"], ["a"]]);
        expect(result.fields.map(f => f.fieldId)).toEqual(["a", "b"]);
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                listNodeFields: {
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

        const error = (await catchError(gateway)) as NavigationMenuGatewayError;

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/NotAuthorized");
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
