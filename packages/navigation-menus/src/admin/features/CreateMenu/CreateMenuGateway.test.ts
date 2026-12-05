import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { NavigationMenuGatewayError } from "~/admin/domain/NavigationMenuGatewayError.js";
import { CreateMenuGateway as GatewayAbstraction } from "./abstractions.js";
import type { CreateMenuInput } from "./abstractions.js";
import { CreateMenuGateway } from "./CreateMenuGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: ReturnType<typeof vi.fn>): IFakeClient => {
    return { execute } as IFakeClient;
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(CreateMenuGateway);
    return container.resolve(GatewayAbstraction);
};

const TRANSPORT_ERROR_CODE = "NavigationMenus/GatewayError";

const INPUT: CreateMenuInput = { title: "Main menu", slug: "main", language: "en-US" };

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute(INPUT);
    } catch (e) {
        return e;
    }
    return undefined;
};

describe("CreateMenuGateway", () => {
    it("sends title, slug and language and returns the new menu id", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                createMenu: { data: { menu: { menuId: "menu-1#0001" } }, error: null }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute(INPUT)).resolves.toBe("menu-1#0001");

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("createMenu(input: $input)");
        expect(params.variables).toEqual({
            input: { title: "Main menu", slug: "main", language: "en-US" }
        });
    });

    it("sends a null language for any language", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { createMenu: { data: { menu: { menuId: "m" } }, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await gateway.execute({ ...INPUT, language: null });

        expect(execute.mock.calls[0][0].variables.input.language).toBeNull();
    });

    it("throws NavigationMenuGatewayError with the API code on an envelope error", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                createMenu: {
                    data: null,
                    error: {
                        code: "NAVIGATION_MENU_SLUG_TAKEN",
                        message: "Identifier taken.",
                        data: { slug: "main" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        const gatewayError = error as NavigationMenuGatewayError;
        expect(gatewayError.code).toBe("NAVIGATION_MENU_SLUG_TAKEN");
        expect(gatewayError.message).toBe("Identifier taken.");
        expect(gatewayError.data).toEqual({ slug: "main" });
    });

    it("throws the transport code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));
        const gateway = createGateway(createFakeClient(execute));

        const error = (await catchError(gateway)) as NavigationMenuGatewayError;

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        expect(error.code).toBe(TRANSPORT_ERROR_CODE);
        expect(error.message).toBe("Network down");
    });

    it("throws the transport code when the response has no data and no error", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { createMenu: { data: null, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = (await catchError(gateway)) as NavigationMenuGatewayError;

        expect(error.code).toBe(TRANSPORT_ERROR_CODE);
    });
});
