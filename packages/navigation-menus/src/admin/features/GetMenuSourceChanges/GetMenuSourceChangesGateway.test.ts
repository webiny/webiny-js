import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GetMenuSourceChangesGateway as GatewayAbstraction } from "./abstractions/index.js";
import { GetMenuSourceChangesGateway } from "./GetMenuSourceChangesGateway.js";
import type { MenuSourceChange } from "~/admin/domain/MenuSourceChange.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(GetMenuSourceChangesGateway);
    return container.resolve(GatewayAbstraction);
};

const changes: MenuSourceChange[] = [
    {
        kind: "added",
        sourceNodeId: "n1",
        nodeId: null,
        title: "News",
        settings: null,
        fieldLabels: null
    },
    {
        kind: "removed",
        sourceNodeId: "n2",
        nodeId: "c2",
        title: null,
        settings: null,
        fieldLabels: null
    }
];

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute("copy-1");
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("GetMenuSourceChangesGateway", () => {
    it("sends getMenuSourceChanges with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { getMenuSourceChanges: { data: changes, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("copy-1")).resolves.toEqual(changes);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("getMenuSourceChanges(menuId: $menuId)");
        expect(params.variables).toEqual({ menuId: "copy-1" });
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                getMenuSourceChanges: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotACopy",
                        message: "Refused.",
                        data: { menuId: "copy-1" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/NotACopy");
        expect(error.data).toEqual({ menuId: "copy-1" });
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
