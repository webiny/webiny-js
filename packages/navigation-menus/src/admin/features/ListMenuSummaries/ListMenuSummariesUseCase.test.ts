import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import type { MenuSummaryList } from "~/admin/domain/MenuSummary.js";
import {
    ListMenuSummariesGateway,
    ListMenuSummariesUseCase as UseCaseAbstraction
} from "./abstractions.js";
import { ListMenuSummariesUseCase } from "./ListMenuSummariesUseCase.js";

describe("ListMenuSummariesUseCase", () => {
    it("passes the gateway result through", async () => {
        const list: MenuSummaryList = { items: [], truncated: true };
        const gateway: ListMenuSummariesGateway.Interface = {
            execute: vi.fn().mockResolvedValue(list)
        };
        const container = new Container();
        container.registerInstance(ListMenuSummariesGateway, gateway);
        container.register(ListMenuSummariesUseCase);

        const result = await container.resolve(UseCaseAbstraction).execute();

        expect(result).toBe(list);
        expect(gateway.execute).toHaveBeenCalledTimes(1);
    });

    it("lets a gateway failure propagate", async () => {
        const gateway: ListMenuSummariesGateway.Interface = {
            execute: vi.fn().mockRejectedValue(new Error("boom"))
        };
        const container = new Container();
        container.registerInstance(ListMenuSummariesGateway, gateway);
        container.register(ListMenuSummariesUseCase);

        await expect(container.resolve(UseCaseAbstraction).execute()).rejects.toThrow("boom");
    });
});
