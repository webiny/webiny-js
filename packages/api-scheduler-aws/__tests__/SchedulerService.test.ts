import { EventBridgeSchedulerService } from "~/features/SchedulerService/EventBridgeSchedulerService.js";
import { WebinyError } from "@webiny/error";
import { mockClient } from "aws-sdk-client-mock";
import {
    CreateScheduleCommand,
    DeleteScheduleCommand,
    GetScheduleCommand,
    ResourceNotFoundException,
    SchedulerClient,
    UpdateScheduleCommand
} from "@webiny/aws-sdk/client-scheduler/index.js";
import { describe, expect, it, vi } from "vitest";
import type { ISchedulerService } from "@webiny/api-scheduler/shared/abstractions.js";

type SchedulerServiceCreateInput = Parameters<ISchedulerService["create"]>[0];

describe("SchedulerService", () => {
    const lambdaArn = "arn:aws:lambda:us-east-1:123456789012:function:test";
    const roleArn = "arn:aws:iam::123456789012:role/test-role";
    const config = {
        lambdaArn,
        roleArn
    };
    const namespace = "test:something";

    const tenant = "root";

    it("creates a schedule successfully", async () => {
        const client = mockClient(SchedulerClient);
        client.on(CreateScheduleCommand).resolves({
            $metadata: {
                httpStatusCode: 999
            }
        });

        const service = new EventBridgeSchedulerService(() => client, config);

        const input: SchedulerServiceCreateInput = {
            id: "schedule-1",
            tenant,
            namespace,
            scheduleFor: new Date(Date.now() + 1000000)
        };

        await service.create(input);
    });

    it("fires an action once more, under another name and with when it was due", async () => {
        const client = mockClient(SchedulerClient);
        client.on(CreateScheduleCommand).resolves({});
        const service = new EventBridgeSchedulerService(() => client, config);
        const scheduleFor = new Date("2026-12-29T12:00:00.000Z");
        const waitingSince = new Date("2026-12-29T12:00:03.000Z");
        const id = "wby-schedule-0123456789abcdef01234567";
        const startedAt = Date.now();

        const action = { id, tenant, namespace, scheduleFor, waitingSince };
        await service.retryLater({ ...action, inSeconds: 10 });

        const [{ args }] = client.commandCalls(CreateScheduleCommand);
        const { Name, ScheduleExpression, Target, ActionAfterCompletion } = args[0].input;
        expect(Name).toMatch(/^wby-schedule-0123456789abcdef01234567-[0-9a-z]+$/);
        expect(Name!.length).toBeLessThanOrEqual(64);
        const [, firesOn] = ScheduleExpression!.match(/^at\((.+)\)$/)!;
        // Not sooner than EventBridge can do it.
        expect(Date.parse(`${firesOn}Z`)).toBeGreaterThanOrEqual(startedAt + 59_000);
        expect(ActionAfterCompletion).toBe("DELETE");
        expect(JSON.parse(Target!.Input!)).toEqual({
            WebinyScheduledAction: {
                id,
                tenant,
                namespace,
                scheduleFor: scheduleFor.toISOString(),
                waitingSince: waitingSince.toISOString()
            }
        });
    });

    it("throws if creating a schedule in the past", async () => {
        const client = mockClient(SchedulerClient);
        client.on(GetScheduleCommand).rejects(
            new ResourceNotFoundException({
                Message: "Resource not found.",
                message: "Resource not found.",
                $metadata: {
                    httpStatusCode: 404
                }
            })
        );
        const service = new EventBridgeSchedulerService(() => client, config);

        const input: SchedulerServiceCreateInput = {
            id: "schedule-1",
            tenant,
            namespace,
            scheduleFor: new Date(Date.now() - 100000)
        };

        try {
            const result = await service.create(input);
            expect(result).toEqual("SHOULD NOT REACH HERE");
        } catch (ex) {
            expect(ex).toBeInstanceOf(WebinyError);
            expect(ex.message).toContain(
                `Cannot create a schedule for "schedule-1" with date in the past`
            );
        }
    });

    it("updates a schedule successfully", async () => {
        const client = mockClient(SchedulerClient);
        client.on(UpdateScheduleCommand).resolves({
            $metadata: {
                httpStatusCode: 999
            }
        });
        client.on(GetScheduleCommand).resolves({
            $metadata: {
                httpStatusCode: 200
            }
        });

        const service = new EventBridgeSchedulerService(() => client, config);

        const input: SchedulerServiceCreateInput = {
            id: "schedule-1",
            tenant,
            namespace,
            scheduleFor: new Date(Date.now() + 1000000)
        };

        await service.update(input);
    });

    it("creates the schedule when updating one that doesn't exist", async () => {
        const client = mockClient(SchedulerClient);
        client
            .on(GetScheduleCommand)
            .rejects(Object.assign(new Error("Not found."), { name: "ResourceNotFoundException" }));
        client.on(CreateScheduleCommand).resolves({ $metadata: { httpStatusCode: 200 } });

        const service = new EventBridgeSchedulerService(() => client, config);

        await service.update({
            id: "schedule-1",
            tenant,
            namespace,
            scheduleFor: new Date(Date.now() + 1000000)
        });

        expect(client.commandCalls(CreateScheduleCommand)).toHaveLength(1);
        expect(client.commandCalls(UpdateScheduleCommand)).toHaveLength(0);
    });

    it("throws if updating a schedule in the past", async () => {
        const client = mockClient(SchedulerClient);
        const service = new EventBridgeSchedulerService(() => client, config);

        const input: SchedulerServiceCreateInput = {
            id: "schedule-1",
            tenant,
            namespace,
            scheduleFor: new Date(Date.now())
        };

        try {
            const result = await service.update(input);
            expect(result).toEqual("SHOULD NOT REACH HERE");
        } catch (ex) {
            expect(ex).toBeInstanceOf(WebinyError);
            expect(ex.message).toContain(
                `Cannot update an existing schedule for "schedule-1" with date in the past`
            );
        }
    });

    it("deletes a schedule successfully if it exists", async () => {
        const client = mockClient(SchedulerClient);
        client.on(DeleteScheduleCommand).resolves({
            $metadata: {
                httpStatusCode: 999
            }
        });

        const service = new EventBridgeSchedulerService(() => client, config);
        vi.spyOn(service, "exists").mockResolvedValue(true);

        await service.delete({
            id: "schedule-1",
            tenant,
            namespace
        });
    });

    it("does not delete a schedule if it does not exist", async () => {
        const client = mockClient(SchedulerClient);
        const service = new EventBridgeSchedulerService(() => client, config);
        vi.spyOn(service, "exists").mockResolvedValue(false);

        try {
            const result = await service.delete({
                id: "schedule-1",
                tenant,
                namespace
            });
            expect(result).toEqual("SHOULD NOT REACH HERE");
        } catch (ex) {
            expect(ex).toBeInstanceOf(WebinyError);
            expect(ex.message).toContain(
                `Cannot delete schedule "schedule-1", tenant "${tenant}", because it does not exist.`
            );
        }
    });

    it("exists returns true if schedule is found", async () => {
        const client = mockClient(SchedulerClient);
        client.on(GetScheduleCommand).resolves({
            $metadata: {
                httpStatusCode: 200
            }
        });

        const service = new EventBridgeSchedulerService(() => client, config);

        const result = await service.exists({
            id: "schedule-1",
            tenant,
            namespace
        });

        expect(result).toEqual(true);
    });

    it("exists returns false if ResourceNotFoundException is thrown", async () => {
        const client = mockClient(SchedulerClient);
        client.on(GetScheduleCommand).callsFake(async () => {
            const error = new Error("Resource not found.");
            error.name = "ResourceNotFoundException";
            throw error;
        });

        const service = new EventBridgeSchedulerService(() => client, config);

        const result = await service.exists({
            id: "schedule-1",
            tenant,
            namespace
        });
        expect(result).toBe(false);
    });

    it("throws on unknown error in exists", async () => {
        const client = mockClient(SchedulerClient);
        client.on(GetScheduleCommand).callsFake(async () => {
            throw new Error("Unknown error.");
        });

        const service = new EventBridgeSchedulerService(() => client, config);

        await expect(() =>
            service.exists({
                id: "schedule-1",
                tenant,
                namespace
            })
        ).rejects.toThrow();
    });

    // Regression: EventBridge Scheduler names must match [0-9a-zA-Z-_.]+ and be <= 64 chars. CMS
    // namespaces ("Cms/Entry/<modelId>") contain "/", so the name must never interpolate them.
    it("uses a valid EventBridge schedule name (the id) for CMS namespaces with slashes", async () => {
        const client = mockClient(SchedulerClient);
        client.on(CreateScheduleCommand).resolves({ $metadata: { httpStatusCode: 200 } });
        // exists() precheck: report "not found" so create() proceeds to CreateScheduleCommand.
        client.on(GetScheduleCommand).callsFake(async () => {
            const error = new Error("Resource not found.");
            error.name = "ResourceNotFoundException";
            throw error;
        });

        const service = new EventBridgeSchedulerService(() => client, config);

        const id = "wby-schedule-d14a6497d5d1b5dd02068b3d";
        await service.create({
            id,
            tenant: "root",
            namespace: "Cms/Entry/article-wby",
            scheduleFor: new Date(Date.now() + 1000000)
        });

        // Both the exists() GetSchedule precheck and CreateSchedule must use the same valid name.
        const getName = client.commandCalls(GetScheduleCommand)[0].args[0].input.Name as string;
        const createName = client.commandCalls(CreateScheduleCommand)[0].args[0].input
            .Name as string;

        expect(createName).toBe(id);
        expect(getName).toBe(id);
        for (const name of [getName, createName]) {
            expect(name).toMatch(/^[0-9a-zA-Z-_.]+$/);
            expect(name.length).toBeLessThanOrEqual(64);
        }
    });
});
