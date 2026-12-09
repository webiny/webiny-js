import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GetPagesByEntryIdsGateway as GatewayAbstraction } from "./abstractions.js";
import { GetPagesByEntryIdsGateway } from "./GetPagesByEntryIdsGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createGateway = (execute: ReturnType<typeof vi.fn>): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, { execute } as IFakeClient);
    container.register(GetPagesByEntryIdsGateway);
    return container.resolve(GatewayAbstraction);
};

const respond = (data: unknown, error: unknown = null) => ({
    websiteBuilder: { listPages: { data, error } }
});

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute(["abc"]);
    } catch (e) {
        return e;
    }
    return undefined;
};

describe("GetPagesByEntryIdsGateway", () => {
    it("reads the pages by entryId in one call and maps the revision to its page id", async () => {
        const execute = vi.fn().mockResolvedValue(
            respond([
                {
                    id: "abc#0002",
                    entryId: "abc",
                    live: null,
                    properties: { title: "Über uns", path: "/de/about", language: "de" }
                }
            ])
        );
        const gateway = createGateway(execute);

        await expect(gateway.execute(["abc", "gone"])).resolves.toEqual([
            {
                entryId: "abc",
                rootEntryId: "abc",
                title: "Über uns",
                path: "/de/about",
                language: "de",
                live: false
            }
        ]);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain(
            "listPages(where: { entryId_in: $entryIds }, limit: $limit)"
        );
        expect(params.query).toMatch(/live\s*\{\s*version\s*\}/);
        expect(params.variables).toEqual({ entryIds: ["abc", "gone"], limit: 2 });
    });

    it("makes no call for no ids", async () => {
        const execute = vi.fn();

        await expect(createGateway(execute).execute([])).resolves.toEqual([]);

        expect(execute).not.toHaveBeenCalled();
    });

    it("keeps the API error code", async () => {
        const execute = vi
            .fn()
            .mockResolvedValue(
                respond(null, { code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" })
            );

        const error = (await catchError(createGateway(execute))) as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("SECURITY_NOT_AUTHORIZED");
    });

    it("throws when the API answers without pages", async () => {
        const execute = vi.fn().mockResolvedValue(respond(null));

        const error = (await catchError(createGateway(execute))) as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));

        const error = (await catchError(createGateway(execute))) as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
