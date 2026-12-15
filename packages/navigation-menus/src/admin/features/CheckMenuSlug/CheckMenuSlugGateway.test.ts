import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CheckMenuSlugGateway as GatewayAbstraction } from "./abstractions/index.js";
import { CheckMenuSlugGateway } from "./CheckMenuSlugGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(CheckMenuSlugGateway);
    return container.resolve(GatewayAbstraction);
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute("main");
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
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
        expect(params.query).toContain("checkMenuSlug(slug: $slug, groupId: $groupId)");
        expect(params.variables).toEqual({ slug: "main" });
    });

    it("sends groupId only when it is given", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                checkMenuSlug: { data: { available: true, takenBy: null }, error: null }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        await gateway.execute("main", "group-1");

        expect(execute.mock.calls[0][0].variables).toEqual({ slug: "main", groupId: "group-1" });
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

    it("throws GatewayError with the API code on an envelope error", async () => {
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

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NOT_AUTHORIZED");
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
