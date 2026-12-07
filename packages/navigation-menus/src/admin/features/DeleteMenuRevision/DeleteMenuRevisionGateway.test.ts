import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import { DeleteMenuRevisionGateway as GatewayAbstraction } from "./abstractions.js";
import { DeleteMenuRevisionGateway } from "./DeleteMenuRevisionGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: ReturnType<typeof vi.fn>): IFakeClient => {
    return { execute } as IFakeClient;
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(DeleteMenuRevisionGateway);
    return container.resolve(GatewayAbstraction);
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute("menu-1#0001");
    } catch (e) {
        return e;
    }
    return undefined;
};

describe("DeleteMenuRevisionGateway", () => {
    it("sends deleteMenuRevision with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { deleteMenuRevision: { data: true, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("menu-1#0001")).resolves.toEqual(true);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("deleteMenuRevision(revisionId: $revisionId)");
        expect(params.variables).toEqual({ revisionId: "menu-1#0001" });
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                deleteMenuRevision: {
                    data: null,
                    error: {
                        code: "NavigationMenus/MenuRevision/PublishedDelete",
                        message: "Refused.",
                        data: { menuId: "menu-1" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = (await catchError(gateway)) as NavigationMenuGatewayError;

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        expect(error.code).toBe("NavigationMenus/MenuRevision/PublishedDelete");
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
