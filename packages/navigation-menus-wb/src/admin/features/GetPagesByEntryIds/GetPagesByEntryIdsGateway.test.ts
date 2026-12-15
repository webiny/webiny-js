import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GetPagesByEntryIdsGateway as GatewayAbstraction } from "./abstractions/index.js";
import { GetPagesByEntryIdsGateway } from "./GetPagesByEntryIdsGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (execute: IFakeClient["execute"]): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, createFakeClient(execute));
    container.register(GetPagesByEntryIdsGateway);
    return container.resolve(GatewayAbstraction);
};

const respond = (data: unknown, error: unknown = null) => ({
    navigationMenusWb: { getPagesByEntryIds: { data, error } }
});

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute(["abc"], "en");
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("GetPagesByEntryIdsGateway", () => {
    it("reads the pages by entryId in one call with the menu language", async () => {
        const execute = vi.fn().mockResolvedValue(
            respond([
                {
                    entryId: "abc",
                    rootEntryId: "abc",
                    title: "Über uns",
                    path: "/de/about",
                    language: "de",
                    isDraft: false,
                    languageMismatch: true
                }
            ])
        );
        const gateway = createGateway(execute);

        await expect(gateway.execute(["abc", "gone"], "en")).resolves.toEqual([
            {
                entryId: "abc",
                rootEntryId: "abc",
                title: "Über uns",
                path: "/de/about",
                language: "de",
                isDraft: false,
                languageMismatch: true
            }
        ]);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain(
            "getPagesByEntryIds(entryIds: $entryIds, language: $language)"
        );
        expect(params.variables).toEqual({ entryIds: ["abc", "gone"], language: "en" });
    });

    it("makes no call for no ids", async () => {
        const execute = vi.fn();

        await expect(createGateway(execute).execute([], "en")).resolves.toEqual([]);

        expect(execute).not.toHaveBeenCalled();
    });

    it("keeps the API error code", async () => {
        const execute = vi
            .fn()
            .mockResolvedValue(
                respond(null, { code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" })
            );

        const error = await catchError(createGateway(execute));

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("SECURITY_NOT_AUTHORIZED");
    });

    it("throws when the API answers without pages", async () => {
        const execute = vi.fn().mockResolvedValue(respond(null));

        const error = await catchError(createGateway(execute));

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));

        const error = await catchError(createGateway(execute));

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
