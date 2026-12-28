import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CreateMenuGateway as GatewayAbstraction } from "./abstractions/index.js";
import type { CreateMenuInput } from "./abstractions/index.js";
import { CreateMenuGateway } from "./CreateMenuGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(CreateMenuGateway);
    return container.resolve(GatewayAbstraction);
};

const INPUT: CreateMenuInput = { title: "Main menu", slug: "main", language: "en-US" };

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute(INPUT);
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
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

    it("throws GatewayError with the API code on an envelope error", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                createMenu: {
                    data: null,
                    error: {
                        code: "NavigationMenus/MenuGroup/SlugTaken",
                        message: "Identifier taken.",
                        data: { slug: "main" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/MenuGroup/SlugTaken");
        expect(error.message).toBe("Identifier taken.");
        expect(error.data).toEqual({ slug: "main" });
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });

    it("throws the default code when the response has no data and no error", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { createMenu: { data: null, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
    });
});
