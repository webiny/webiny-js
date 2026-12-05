import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { NavigationMenuGatewayError } from "~/admin/domain/NavigationMenuGatewayError.js";
import { CheckMenuSlugGateway as GatewayAbstraction } from "./abstractions.js";
import { CheckMenuSlugGateway } from "./CheckMenuSlugGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: ReturnType<typeof vi.fn>): IFakeClient => {
    return { execute } as IFakeClient;
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(CheckMenuSlugGateway);
    return container.resolve(GatewayAbstraction);
};

const TRANSPORT_ERROR_CODE = "NavigationMenus/GatewayError";

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute("main");
    } catch (e) {
        return e;
    }
    return undefined;
};

describe("CheckMenuSlugGateway", () => {
    it("reports an available identifier", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                checkMenuSlug: { data: { available: true, takenBy: null }, error: null }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("main")).resolves.toEqual({
            available: true,
            takenByTitle: null
        });

        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("checkMenuSlug(slug: $slug)");
        expect(params.variables).toEqual({ slug: "main" });
    });

    it("maps takenBy.title", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                checkMenuSlug: {
                    data: {
                        available: false,
                        takenBy: { groupId: "g1", rootMenuId: "m1", title: "Main menu" }
                    },
                    error: null
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("main")).resolves.toEqual({
            available: false,
            takenByTitle: "Main menu"
        });
    });

    it("throws NavigationMenuGatewayError with the API code on an envelope error", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                checkMenuSlug: {
                    data: null,
                    error: { code: "NOT_AUTHORIZED", message: "Not authorized.", data: null }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        expect((error as NavigationMenuGatewayError).code).toBe("NOT_AUTHORIZED");
    });

    it("throws the transport code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));
        const gateway = createGateway(createFakeClient(execute));

        const error = (await catchError(gateway)) as NavigationMenuGatewayError;

        expect(error.code).toBe(TRANSPORT_ERROR_CODE);
        expect(error.message).toBe("Network down");
    });
});
