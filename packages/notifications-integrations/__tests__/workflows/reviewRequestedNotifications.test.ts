import { describe, expect, it } from "vitest";
import { Container, Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { CreateNotificationUseCase } from "@webiny/notifications/api/features/CreateNotification/index.js";
import { NotificationPersistenceError } from "@webiny/notifications/api/domain/notification/errors.js";
import { WorkflowModelParserService } from "@webiny/api-workflows/features/model/WorkflowModelParserService/index.js";
import { ReviewNotificationSink } from "@webiny/api-workflows/features/notifications/ReviewNotificationSink/index.js";
import type { NotificationMessage } from "@webiny/api-workflows/domain/notifications/types.js";
import type { Actor, ReviewData } from "@webiny/api-workflows/domain/review/types.js";
import { WorkflowNotificationsFeature } from "~/api/workflows/feature.js";

const SECRET = "SECRET-TOKEN-4711";
const CREATE_TEXT = "Could not store a workflow review notification in the inbox.";

const REQUESTER: Actor = {
    type: "user",
    id: "user-requester",
    displayName: "Rita Requester",
    identityType: "admin"
};

const review = {
    id: "review-1",
    model: "cms.article",
    targetId: "entry-1",
    title: "Spring launch",
    createdBy: REQUESTER,
    steps: [
        { id: "editorial", title: "Editorial check" },
        { id: "legal", title: "Legal sign-off" }
    ]
} as unknown as ReviewData;

const createMessage = (body: string): NotificationMessage => {
    return {
        title: "Toast title",
        body,
        subject: "Subject",
        text: "Text",
        linkLabel: "Open content",
        link: "content",
        footer: "Footer"
    };
};

interface LoggedError {
    fields: Record<string, unknown>;
    message: string;
}

class RecordingLogger {
    public readonly errors: LoggedError[] = [];

    public error(fields: Record<string, unknown>, message: string): void {
        this.errors.push({ fields, message });
    }
}

/** Records every input; fails or throws for the recipient ids it is told to. */
class RecordingCreateNotification {
    public readonly created: CreateNotificationUseCase.Input[] = [];
    public readonly failFor = new Set<string>();
    public readonly throwFor = new Set<string>();

    public async execute(input: CreateNotificationUseCase.Input) {
        if (this.throwFor.has(input.recipientId)) {
            throw new Error(`The storage crashed ${SECRET}.`);
        }
        if (this.failFor.has(input.recipientId)) {
            return Result.fail(new NotificationPersistenceError(new Error(SECRET)));
        }
        this.created.push(input);
        return Result.ok({});
    }
}

const setup = () => {
    const createNotification = new RecordingCreateNotification();
    const logger = new RecordingLogger();
    const container = new Container();
    container.registerInstance(
        CreateNotificationUseCase,
        createNotification as unknown as CreateNotificationUseCase.Interface
    );
    container.registerInstance(WorkflowModelParserService, {
        parse: () => ({ app: "cms", modelId: "article" })
    } as unknown as WorkflowModelParserService.Interface);
    container.registerInstance(Logger, logger as unknown as Logger.Interface);
    WorkflowNotificationsFeature.register(container);
    const sinks = container.resolveAll(ReviewNotificationSink);
    const receive = (params: Omit<ReviewNotificationSink.Params, "review">) => {
        return sinks[0].receive({ review, ...params });
    };
    return { sinks, createNotification, logger, receive };
};

describe("review requested inbox notifications (D6)", () => {
    it("registers one sink", () => {
        const { sinks } = setup();

        expect(sinks).toHaveLength(1);
    });

    it("stores one notification for the owner of an assigned step, naming the requester", async () => {
        const { createNotification, receive } = setup();

        await receive({
            stepId: "legal",
            event: "assigned",
            deliveries: [
                {
                    recipients: [{ id: "user-anna", displayName: "Anna" }],
                    message: createMessage("Legal sign-off · assigned to you")
                }
            ]
        });

        expect(createNotification.created).toEqual([
            {
                recipientId: "user-anna",
                type: "reviewRequested",
                actor: { id: REQUESTER.id, displayName: "Rita Requester", type: "admin" },
                title: "Spring launch",
                snippet: "Legal sign-off · assigned to you",
                link: { app: "cms", contentId: "article:entry-1" }
            }
        ]);
    });

    it("stores one notification per pool member, with the text of their delivery", async () => {
        const { createNotification, receive } = setup();

        await receive({
            stepId: "editorial",
            event: "poolReached",
            deliveries: [
                {
                    recipients: [
                        { id: "user-anna", displayName: "Anna" },
                        { id: "user-bob", displayName: "Bob" }
                    ],
                    message: createMessage("Legal pool")
                },
                {
                    recipients: [{ id: "user-cid", displayName: "Cid" }],
                    message: createMessage("Marketing pool")
                }
            ]
        });

        expect(
            createNotification.created
                .map(item => [item.recipientId, item.type, item.snippet])
                .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
        ).toEqual([
            ["user-anna", "reviewRequested", "Legal pool"],
            ["user-bob", "reviewRequested", "Legal pool"],
            ["user-cid", "reviewRequested", "Marketing pool"]
        ]);
    });

    it("ignores every other event, so approved and rejected are not stored twice", async () => {
        const { createNotification, receive } = setup();
        const deliveries = [
            {
                recipients: [{ id: "user-anna", displayName: "Anna" }],
                message: createMessage("Body")
            }
        ];

        for (const event of [
            "reassigned",
            "takenOver",
            "approved",
            "rejected",
            "failed",
            "cancelled"
        ] as const) {
            // oxlint-disable-next-line no-await-in-loop -- one call per event, in order.
            await receive({ stepId: "legal", event, deliveries });
        }

        expect(createNotification.created).toEqual([]);
    });

    it("logs a failed or throwing write without its message, and still stores the others", async () => {
        const { createNotification, logger, receive } = setup();
        createNotification.failFor.add("user-anna");
        createNotification.throwFor.add("user-bob");

        await expect(
            receive({
                stepId: "editorial",
                event: "poolReached",
                deliveries: [
                    {
                        recipients: [
                            { id: "user-anna", displayName: "Anna" },
                            { id: "user-bob", displayName: "Bob" },
                            { id: "user-cid", displayName: "Cid" }
                        ],
                        message: createMessage("Body")
                    }
                ]
            })
        ).resolves.toBeUndefined();

        expect(createNotification.created.map(item => item.recipientId)).toEqual(["user-cid"]);
        expect(
            logger.errors
                .map(item => [item.message, item.fields.recipientId])
                .sort((a, b) => String(a[1]).localeCompare(String(b[1])))
        ).toEqual([
            [CREATE_TEXT, "user-anna"],
            [CREATE_TEXT, "user-bob"]
        ]);
        expect(JSON.stringify(logger.errors)).not.toContain(SECRET);
    });
});
