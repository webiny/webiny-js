// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import { DateFormatter } from "@webiny/app-admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GetScheduledActionGateway } from "~/features/getScheduledAction/abstractions.js";
import { GetScheduledActionUseCase } from "~/features/getScheduledAction/GetScheduledActionUseCase.js";
import { CancelScheduledActionGateway } from "~/features/cancelScheduledAction/abstractions.js";
import { CancelScheduledActionUseCase } from "~/features/cancelScheduledAction/CancelScheduledActionUseCase.js";
import { SchedulePublishActionGateway } from "~/features/schedulePublishAction/abstractions.js";
import { SchedulePublishActionUseCase } from "~/features/schedulePublishAction/SchedulePublishActionUseCase.js";
import { ScheduleUnpublishActionGateway } from "~/features/scheduleUnpublishAction/abstractions.js";
import { ScheduleUnpublishActionUseCase } from "~/features/scheduleUnpublishAction/ScheduleUnpublishActionUseCase.js";
import { ScheduleActionType } from "~/types.js";
import { ScheduleDialogPresenter as Abstraction } from "./abstractions.js";
import { ScheduleDialogPresenter } from "./ScheduleDialogPresenter.js";

const apiError = () =>
    new GatewayError({
        code: "Scheduler/ScheduledAction/InvalidDate",
        message: "Cannot schedule in the past",
        data: { scheduleFor: "2020-01-01T10:00:00.000Z" }
    });

/*
 * `useScheduleDialog` shows a success toast and runs `onCompleted` once `schedule()` or
 * `cancel()` resolves, and shows the error when they reject. So a failed action must reject with
 * the API's error, and the dialog must not be left loading.
 *
 * The real use cases run; only the gateways are mocked.
 */
const setup = (params: { fail: boolean; getExecute?: () => Promise<unknown> }) => {
    const execute = vi.fn(async () => {
        if (params.fail) {
            throw apiError();
        }
        return { item: {} };
    });

    const container = new Container();

    container.registerInstance(EventPublisher, { publish: async () => {} });
    container.registerInstance(GetScheduledActionGateway, {
        execute: params.getExecute ?? vi.fn(async () => null)
    } as any);
    container.registerInstance(CancelScheduledActionGateway, { execute } as any);
    container.registerInstance(SchedulePublishActionGateway, { execute } as any);
    container.registerInstance(ScheduleUnpublishActionGateway, { execute } as any);
    container.register(GetScheduledActionUseCase);
    container.register(CancelScheduledActionUseCase);
    container.register(SchedulePublishActionUseCase);
    container.register(ScheduleUnpublishActionUseCase);
    container.registerInstance(DateFormatter, { format: () => "" } as any);
    container.register(ScheduleDialogPresenter);

    return container.resolve(Abstraction);
};

const scheduleParams = (actionType: ScheduleActionType) => ({
    namespace: "cms/article",
    targetId: "entry-1#0001",
    scheduleOn: new Date("2030-01-01T10:00:00.000Z"),
    actionType
});

describe("ScheduleDialogPresenter", () => {
    it.each([ScheduleActionType.publish, ScheduleActionType.unpublish])(
        "rejects when scheduling %s fails",
        async actionType => {
            const presenter = setup({ fail: true });

            const error = await presenter.schedule(scheduleParams(actionType)).catch(e => e);

            expect(error).toBeInstanceOf(DomainError);
            expect(error.reason).toBeInstanceOf(GatewayError);
            expect(error.code).toBe("Scheduler/ScheduledAction/InvalidDate");
            expect(error.message).toBe("Cannot schedule in the past");
            expect(error.data).toEqual({ scheduleFor: "2020-01-01T10:00:00.000Z" });
            expect(presenter.vm.loading).toBe(false);
        }
    );

    it("rejects when cancelling fails", async () => {
        const presenter = setup({ fail: true });

        await expect(
            presenter.cancel({ id: "action-1", namespace: "cms/article" })
        ).rejects.toThrow("Cannot schedule in the past");
        expect(presenter.vm.loading).toBe(false);
    });

    it("resolves when scheduling and cancelling succeed", async () => {
        const presenter = setup({ fail: false });

        await expect(
            presenter.schedule(scheduleParams(ScheduleActionType.publish))
        ).resolves.toBeUndefined();
        await expect(
            presenter.cancel({ id: "action-1", namespace: "cms/article" })
        ).resolves.toBeUndefined();
        expect(presenter.vm.loading).toBe(false);
    });

    /*
     * The dialog loads the existing schedule before it opens. A failed load used to leave the
     * entry empty, which reads as "nothing scheduled" and invites scheduling a duplicate.
     */
    it("rejects when loading the scheduled action fails", async () => {
        const presenter = setup({
            fail: false,
            getExecute: async () => {
                throw new GatewayError({ message: "Could not fetch scheduled action." });
            }
        });

        await expect(presenter.load({ namespace: "cms/article", id: "entry-1" })).rejects.toThrow(
            "Could not fetch scheduled action."
        );
        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.entry).toBeNull();
    });

    it("resolves with no entry when nothing is scheduled", async () => {
        const presenter = setup({ fail: false, getExecute: async () => null });

        await expect(
            presenter.load({ namespace: "cms/article", id: "entry-1" })
        ).resolves.toBeUndefined();
        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.entry).toBeNull();
    });
});
