import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { TimelineRecord } from "~/admin/domain/TimelineRecord.js";
import type { TimelineRecordDto } from "~/admin/domain/TimelineRecordDto.js";
import { ListActivityRecordsFeature } from "~/admin/features/listActivityRecords/feature.js";
import { ListActivityRecordsGateway } from "~/admin/features/listActivityRecords/index.js";
import { ListActivityRecordsUseCase } from "~/admin/features/listActivityRecords/index.js";

const dto = (id: string): TimelineRecordDto => {
    return {
        id,
        targetType: "cms-entry",
        targetId: "abc",
        revision: "abc#0001",
        timestamp: "2026-09-10T10:00:00.000Z",
        actor: { id: "u-1", type: "admin", displayName: "Ada" },
        action: "entry.update",
        source: "admin",
        correlationId: `corr-${id}`,
        changeset: [{ path: "title", label: "Title", operation: null }],
        truncated: false,
        subject: null,
        hasNote: false,
        summary: null,
        summaryKind: null,
        summaryRunId: id,
        summaryPending: false
    };
};

const params: ListActivityRecordsUseCase.Params = {
    targetType: "cms-entry",
    targetId: "abc",
    modelId: "article",
    revision: "abc#0002",
    actorId: "u-1",
    limit: 25,
    after: "cursor-1"
};

const createUseCase = (gateway: ListActivityRecordsGateway.Interface) => {
    const container = new Container();
    ListActivityRecordsFeature.register(container);
    container.registerInstance(ListActivityRecordsGateway, gateway);

    return container.resolve(ListActivityRecordsUseCase);
};

describe("ListActivityRecordsUseCase", () => {
    it("returns the page as timeline records, with the API's cursor", async () => {
        const gateway: ListActivityRecordsGateway.Interface = {
            execute: async () => ({ records: [dto("rec-1")], cursor: "cursor-2", hasMore: true })
        };
        const useCase = createUseCase(gateway);

        const result = await useCase.execute(params);

        expect(result.isOk()).toBe(true);
        const page = result.value;
        expect(page.records[0]).toBeInstanceOf(TimelineRecord);
        expect(page.records[0]!.id).toBe("rec-1");
        expect(page.cursor).toBe("cursor-2");
        expect(page.hasMore).toBe(true);
    });

    it("passes the filters, page size and cursor to the gateway unchanged", async () => {
        const execute = vi.fn(async () => ({ records: [], cursor: null, hasMore: false }));
        const useCase = createUseCase({ execute });

        await useCase.execute(params);

        expect(execute).toHaveBeenCalledWith(params);
    });

    it("fails with the API's code when the gateway throws, so callers can tell refusals apart", async () => {
        const refusal = new GatewayError({
            code: "ActivityLog/Timeline/NotAuthorized",
            message: "Not authorized to read activity for this target."
        });
        const gateway: ListActivityRecordsGateway.Interface = {
            execute: async () => {
                throw refusal;
            }
        };
        const useCase = createUseCase(gateway);

        const result = await useCase.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("ActivityLog/Timeline/NotAuthorized")).toBe(true);
        expect(result.error.message).toBe("Not authorized to read activity for this target.");
    });

    it("fails rather than throws when the gateway breaks its contract", async () => {
        const gateway: ListActivityRecordsGateway.Interface = {
            execute: async () => {
                throw new Error("socket hang up");
            }
        };
        const useCase = createUseCase(gateway);

        const result = await useCase.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error.message).toBe("socket hang up");
    });
});

/** A GraphQL client that answers every request with one response, and keeps the requests. */
class FakeGraphQLClient implements MainGraphQLClient.Interface {
    readonly requests: MainGraphQLClient.Request[] = [];

    constructor(private readonly response: unknown) {}

    async execute<TResult>(params: MainGraphQLClient.Request): Promise<TResult> {
        this.requests.push(params);
        const response: TResult = this.response as TResult;
        return response;
    }
}

describe("ListActivityRecordsGqlGateway", () => {
    const createGateway = (response: unknown) => {
        const client = new FakeGraphQLClient(response);
        const container = new Container();
        container.registerInstance(MainGraphQLClient, client);
        ListActivityRecordsFeature.register(container);

        return { client, gateway: container.resolve(ListActivityRecordsGateway) };
    };

    it("reads the records and the pagination meta from the activityLog query", async () => {
        const { client, gateway } = createGateway({
            activityLog: {
                listRecords: {
                    data: [dto("rec-1")],
                    meta: { cursor: "cursor-2", hasMoreItems: true },
                    error: null
                }
            }
        });

        const page = await gateway.execute(params);

        expect(page.records.map(record => record.id)).toEqual(["rec-1"]);
        expect(page.cursor).toBe("cursor-2");
        expect(page.hasMore).toBe(true);
        expect(client.requests[0]!.variables).toEqual({
            targetType: "cms-entry",
            targetId: "abc",
            modelId: "article",
            revision: "abc#0002",
            actorId: "u-1",
            limit: 25,
            after: "cursor-1"
        });
    });

    it("asks for which fields changed, never for content values", async () => {
        // A query asking for anything that holds a value would carry content past the API's
        // decision about who may see it.
        const { client, gateway } = createGateway({
            activityLog: { listRecords: { data: [], meta: null, error: null } }
        });

        await gateway.execute(params);

        const query = String(client.requests[0]!.query);
        expect(query).not.toMatch(/\bvalues\b/);
        expect(query).not.toMatch(/\bsummaryState\b/);
    });

    it("throws the API's error as a GatewayError with its code", async () => {
        const { gateway } = createGateway({
            activityLog: {
                listRecords: {
                    data: null,
                    meta: null,
                    error: { code: "ActivityLog/Target/NotFound", message: "Target was not found." }
                }
            }
        });

        let failure: unknown = null;
        try {
            await gateway.execute(params);
        } catch (error) {
            failure = error;
        }

        expect(failure).toBeInstanceOf(GatewayError);
        expect(failure).toMatchObject({ code: "ActivityLog/Target/NotFound" });
    });
});
