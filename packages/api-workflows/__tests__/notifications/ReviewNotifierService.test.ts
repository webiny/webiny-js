import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MailerService } from "@webiny/api-mailer";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { ListUsersUseCase } from "@webiny/api-core/features/users/ListUsers/index.js";
import {
    WebsocketsListConnectionsUseCase,
    WebsocketsSendToConnectionsUseCase
} from "@webiny/api-websockets/exports/api.js";
import { createContextHandler } from "~tests/__helpers/handler.js";
import { captureLoggedErrors, loggedErrors } from "~tests/__helpers/CapturingLogger.js";
import { registerFaultyTenantContext, tenantFault } from "~tests/__helpers/FaultyTenantContext.js";
import { FakeListUsers, type FakeUser } from "~tests/__helpers/FakeListUsers.js";
import { RecordingMailer } from "~tests/__helpers/RecordingMailer.js";
import { FakeWebsocketConnections } from "~tests/__helpers/FakeWebsocketConnections.js";
import { RecordingWebsocketsSend } from "~tests/__helpers/RecordingWebsocketsSend.js";
import { RecordingReviewWebsocketSender } from "~tests/__helpers/RecordingReviewWebsocketSender.js";
import { RecordingNotificationTransport } from "~tests/__helpers/RecordingNotificationTransport.js";
import { FakeWorkflowsAdminUrl } from "~tests/__helpers/FakeWorkflowsAdminUrl.js";
import { FakeReviewTargetLink } from "~tests/__helpers/FakeReviewTargetLink.js";
import {
    readableTeams,
    readableUsers,
    readAccessCalls,
    readChecks,
    throwingReadChecks
} from "~tests/__helpers/FakeReviewTargetReadAccess.js";
import {
    createReviewStep,
    createStartedReview,
    createWorkflow
} from "~tests/__helpers/fixtures.js";
import { WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION } from "~/features/notifications/shared/constants.js";
import type {
    NotificationMessage,
    WorkflowNotificationWebsocketData
} from "~/domain/notifications/types.js";
import type { ReviewData } from "~/domain/review/types.js";
import { NotificationTransport } from "~/features/notifications/NotificationTransport/index.js";
import { NotificationRecipientService } from "~/features/notifications/NotificationRecipientService/index.js";
import { NotificationRecipientServiceFeature } from "~/features/notifications/NotificationRecipientService/feature.js";
import { WorkflowsAdminUrlService } from "~/features/notifications/WorkflowsAdminUrlService/index.js";
import { ReviewTargetLink } from "~/features/notifications/ReviewTargetLink/index.js";
import { ReviewTargetLinkService } from "~/features/notifications/ReviewTargetLinkService/index.js";
import { ReviewTargetLinkServiceFeature } from "~/features/notifications/ReviewTargetLinkService/feature.js";
import { ReviewNotifierService } from "~/features/notifications/ReviewNotifierService/index.js";
import { ReviewNotifierServiceFeature } from "~/features/notifications/ReviewNotifierService/feature.js";
import { ReviewRecipientReadFilter } from "~/features/notifications/ReviewRecipientReadFilter/index.js";
import { ReviewRecipientReadFilterFeature } from "~/features/notifications/ReviewRecipientReadFilter/feature.js";
import { ReviewWebsocketSender } from "~/features/notifications/ReviewWebsocketSender/index.js";
import { ReviewWebsocketSenderFeature } from "~/features/notifications/ReviewWebsocketSender/feature.js";
import { ReviewNotificationSink } from "~/features/notifications/ReviewNotificationSink/index.js";

const SECRET = "SECRET-TOKEN-4711";
const WEBSOCKET_TEXT = "Could not send a workflow websocket notification.";
const LOOKUP_TEXT = "Could not look up the users to notify.";
const NO_ADAPTER_TEXT = "No read access adapter answers for the namespace of a notification.";
const READ_CHECK_TEXT = "Could not check which users to notify can read the content.";
const TRANSPORT_TEXT = "Could not send a workflow notification through a transport.";
const UNKNOWN_TRANSPORT_TEXT = "A step names a notification transport that is not registered.";
const SINK_TEXT = "Could not keep a workflow notification in a notification sink.";
const LINK_TEXT = "Could not build the workflow notification link.";
const MAIL_TEXT = "Could not send a workflow notification e-mail.";

const ANNA: NotificationRecipientService.Recipient = { id: "user-anna", displayName: "Anna" };
const BOB: NotificationRecipientService.Recipient = { id: "user-bob", displayName: "Bob" };

const USERS: FakeUser[] = [
    { id: "user-anna", displayName: "Anna", teams: [] },
    { id: "user-bob", displayName: "Bob", teams: [] }
];

const MESSAGE: NotificationMessage = {
    title: "“Article 1” was approved",
    body: "All steps approved. It’s ready to publish.",
    subject: "Approved: Article 1",
    text: "Every step approved this revision. It’s ready to publish.",
    linkLabel: "Open content",
    link: "content",
    footer: "You get this e-mail because you requested this review."
};

const DETAILS_MESSAGE: NotificationMessage = {
    title: "“Article 1” was reassigned to Bob",
    body: "Legal review · reassigned by Mona. You no longer own this step.",
    subject: "Reassigned: Article 1 (Legal review)",
    text: "Mona reassigned this step to Bob. You don’t need to review it any more.",
    linkLabel: "View review details",
    link: "reviewDetails",
    footer: "You get this e-mail because you owned this step."
};

/** The details every transport gets for the "legal" step of `createReview`. */
const LEGAL_DETAILS: NotificationTransport.MessageDetails = {
    contentType: "Article",
    contentTitle: "Article 1",
    stepNumber: 1,
    stepCount: 3,
    stepTitle: "Legal review",
    requester: "Rita Requester"
};

/**
 * Two steps with different channels (Review Focus 8): "legal" lists `chat` twice, an unknown
 * `missing` and `chat-b`; "editorial" lists `chat-b` only; "plain" lists nothing.
 */
const createReview = (): ReviewData => {
    const workflow = createWorkflow({
        steps: [
            {
                ...createReviewStep({ id: "legal", title: "Legal review", allowManualPick: true }),
                notifications: [{ id: "chat" }, { id: "missing" }, { id: "chat" }, { id: "chat-b" }]
            },
            {
                ...createReviewStep({ id: "editorial", title: "Editorial review" }),
                notifications: [{ id: "chat-b" }]
            },
            createReviewStep({ id: "plain", title: "Plain review" })
        ]
    });
    return createStartedReview({ workflow }).toData();
};

/** The same review, but "legal" notifies through the built-in e-mail transport. */
const createMailReview = (): ReviewData => {
    const review = createReview();
    review.steps[0].notifications = [{ id: "e-mail" }];
    return review;
};

/** A sink that records what it gets; with `mode: "throw"` it throws (a broken sink). */
class RecordingSink implements ReviewNotificationSink.Interface {
    public readonly received: ReviewNotificationSink.Params[] = [];
    public mode: "ok" | "throw" = "ok";

    public async receive(params: ReviewNotificationSink.Params): Promise<void> {
        this.received.push(structuredClone(params));
        if (this.mode === "throw") {
            throw new Error(`The sink crashed ${SECRET}.`);
        }
    }
}

class ThrowingListUsers implements ListUsersUseCase.Interface {
    public async execute(): Promise<never> {
        throw new Error(`The user lookup crashed for anna@webiny.test ${SECRET}.`);
    }
}

class ThrowingReadFilter implements ReviewRecipientReadFilter.Interface {
    public async filter(): Promise<ReviewRecipientReadFilter.User[]> {
        throw new Error(`The read filter crashed ${SECRET}.`);
    }
}

class ThrowingLinkService implements ReviewTargetLinkService.Interface {
    public async getUrl(): Promise<string | null> {
        throw new Error("The link service crashed.");
    }
}

class ThrowingRecipientService implements NotificationRecipientService.Interface {
    public async listPool(): NotificationRecipientService.PoolReturn {
        throw new Error("Not used by these tests.");
    }

    public async listUsers(): NotificationRecipientService.UsersReturn {
        throw new Error(`The recipient service crashed ${SECRET}.`);
    }
}

/**
 * What a test changes in a `notify` call. `recipients` and `message` make the one delivery most
 * tests need; `deliveries` replaces it.
 */
interface NotifyOverrides {
    review?: ReviewData;
    stepId?: string | null;
    event?: ReviewNotifierService.Params["event"];
    recipients?: NotificationRecipientService.Recipient[];
    message?: NotificationMessage;
    deliveries?: ReviewNotifierService.Delivery[];
}

interface SetupParams {
    users?: ListUsersUseCase.Interface;
    /** The admin users the default user lookup knows; `USERS` when omitted. */
    directory?: FakeUser[];
    link?: ReviewTargetLinkService.Interface;
    recipients?: NotificationRecipientService.Interface;
    sender?: ReviewWebsocketSender.Interface;
    sinks?: ReviewNotificationSink.Interface[];
    readFilter?: ReviewRecipientReadFilter.Interface;
}

const setup = async (params: SetupParams = {}) => {
    const order: string[] = [];
    const mailer = new RecordingMailer();
    const connections = new FakeWebsocketConnections();
    const sends = new RecordingWebsocketsSend();
    const chat = new RecordingNotificationTransport("chat", order);
    const chatB = new RecordingNotificationTransport("chat-b", order);
    const adminUrl = new FakeWorkflowsAdminUrl();
    const link = new FakeReviewTargetLink();
    const users = new FakeListUsers(params.directory ?? USERS);
    const { context } = await createContextHandler({
        setup: container => {
            captureLoggedErrors(container);
            registerFaultyTenantContext(container);
            container.registerInstance(MailerService, mailer);
            container.registerInstance(WebsocketsListConnectionsUseCase, connections);
            container.registerInstance(WebsocketsSendToConnectionsUseCase, sends);
            container.registerInstance(NotificationTransport, chat);
            container.registerInstance(NotificationTransport, chatB);
            container.registerInstance(WorkflowsAdminUrlService, adminUrl);
            container.registerInstance(ReviewTargetLink, link);
            container.registerInstance(ListUsersUseCase, params.users ?? users);
            NotificationRecipientServiceFeature.register(container);
            ReviewTargetLinkServiceFeature.register(container);
            ReviewWebsocketSenderFeature.register(container);
            ReviewRecipientReadFilterFeature.register(container);
            ReviewNotifierServiceFeature.register(container);
            if (params.readFilter) {
                container.registerInstance(ReviewRecipientReadFilter, params.readFilter);
            }
            if (params.recipients) {
                container.registerInstance(NotificationRecipientService, params.recipients);
            }
            if (params.link) {
                container.registerInstance(ReviewTargetLinkService, params.link);
            }
            if (params.sender) {
                container.registerInstance(ReviewWebsocketSender, params.sender);
            }
            for (const sink of params.sinks ?? []) {
                container.registerInstance(ReviewNotificationSink, sink);
            }
        }
    });
    const notifier = context.container.resolve(ReviewNotifierService);
    const tenantId = context.container.resolve(TenantContext).getTenant().id;

    return {
        order,
        mailer,
        connections,
        sends,
        chat,
        chatB,
        adminUrl,
        link,
        users,
        tenantId,
        notify: (overrides: NotifyOverrides = {}): Promise<void> => {
            const deliveries = overrides.deliveries ?? [
                {
                    recipients: overrides.recipients ?? [ANNA, BOB],
                    message: overrides.message ?? MESSAGE
                }
            ];
            return notifier.notify({
                review: overrides.review ?? createReview(),
                stepId: overrides.stepId === undefined ? "legal" : overrides.stepId,
                event: overrides.event ?? "approved",
                deliveries
            });
        }
    };
};

describe("ReviewNotifierService (R186-R188, R192-R197)", () => {
    beforeEach(() => {
        loggedErrors.length = 0;
        tenantFault.mode = "none";
        readChecks.length = 0;
        readAccessCalls.length = 0;
        throwingReadChecks.clear();
        readableTeams.clear();
        readableUsers.clear();
        for (const user of USERS) {
            readableUsers.add(user.id);
        }
    });

    afterEach(() => {
        tenantFault.mode = "none";
    });

    describe("websocket (R187, R188)", () => {
        it("sends one frame with exactly the R187 data, to the recipient's current-tenant connection", async () => {
            const { notify, connections, sends, tenantId } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");
            const review = createReview();

            await notify({ review, stepId: "editorial", recipients: [ANNA] });

            expect(sends.sent).toEqual([
                {
                    connections: [{ connectionId: "conn-anna", endpoint: "wss://websockets.test" }],
                    message: {
                        action: WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION,
                        data: {
                            event: "approved",
                            reviewId: "review-1",
                            stepId: "editorial",
                            namespace: "cms.article",
                            targetId: "article-1",
                            targetRevisionId: "article-1#0001",
                            title: MESSAGE.title,
                            body: MESSAGE.body,
                            link: "content",
                            linkLabel: "Open content"
                        }
                    }
                }
            ]);
            expect(Object.keys(sends.sent[0].message.data ?? {}).sort()).toEqual([
                "body",
                "event",
                "link",
                "linkLabel",
                "namespace",
                "reviewId",
                "stepId",
                "targetId",
                "targetRevisionId",
                "title"
            ]);
            expect(Object.keys(sends.sent[0].message).sort()).toEqual(["action", "data"]);
            expect(connections.calls).toEqual([{ where: { identityId: "user-anna" } }]);
        });

        it("carries a null stepId and the namespace of the review", async () => {
            const { notify, connections, sends, tenantId } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");

            await notify({ stepId: null, event: "cancelled", recipients: [ANNA] });

            expect(sends.sent[0].message.data).toMatchObject({
                event: "cancelled",
                stepId: null,
                namespace: "cms.article"
            });
        });

        it("sends only to the recipients, never to other users with connections", async () => {
            const { notify, connections, sends, tenantId } = await setup();
            connections
                .connect("user-anna", tenantId, "conn-anna")
                .connect("user-bob", tenantId, "conn-bob")
                .connect("user-dan", tenantId, "conn-dan");

            await notify({ recipients: [ANNA] });

            expect(
                sends.sent.map(frame => frame.connections.map(item => item.connectionId))
            ).toEqual([["conn-anna"]]);
        });

        it("sends one frame per recipient, with every connection of that recipient in the tenant", async () => {
            const { notify, connections, sends, tenantId } = await setup();
            connections
                .connect("user-anna", tenantId, "anna-tab-1")
                .connect("user-anna", tenantId, "anna-tab-2")
                .connect("user-bob", tenantId, "bob-tab-1");

            await notify();

            // Order-independent: batches run concurrently.
            const frames = sends.sent
                .map(frame => frame.connections.map(item => item.connectionId).sort())
                .sort((a, b) => a[0].localeCompare(b[0]));
            expect(frames).toEqual([["anna-tab-1", "anna-tab-2"], ["bob-tab-1"]]);
        });

        it("sends a recipient listed twice once", async () => {
            const { notify, connections, sends, tenantId } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");

            await notify({ recipients: [ANNA, ANNA] });

            expect(sends.sent).toHaveLength(1);
            expect(connections.calls).toHaveLength(1);
        });

        it("does nothing at all without recipients", async () => {
            const { notify, connections, sends, users } = await setup();

            await notify({ recipients: [] });

            expect(connections.calls).toEqual([]);
            expect(sends.sent).toEqual([]);
            expect(users.calls).toEqual([]);
        });

        it("makes no list call for a recipient with an empty or missing id (R188)", async () => {
            const { notify, connections, sends, tenantId } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");

            await notify({
                stepId: "plain",
                recipients: [
                    { id: "", displayName: "Nobody" },
                    { id: undefined as unknown as string, displayName: "Undefined" }
                ]
            });

            expect(connections.calls).toEqual([]);
            expect(sends.sent).toEqual([]);
            expect(loggedErrors).toEqual([]);
        });

        it("still notifies the recipients with an id when others have none", async () => {
            const { notify, connections, sends, tenantId } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");

            await notify({ recipients: [{ id: "", displayName: "Nobody" }, ANNA] });

            expect(connections.calls).toEqual([{ where: { identityId: "user-anna" } }]);
            expect(sends.sent).toHaveLength(1);
        });

        it("sends to the connection of the current tenant only, not to the same user in another tenant (R188, A63)", async () => {
            const { notify, connections, sends, tenantId } = await setup();
            connections
                .connect("user-anna", "another-tenant", "conn-other-tenant")
                .connect("user-anna", tenantId, "conn-this-tenant");

            await notify({ recipients: [ANNA] });

            expect(sends.sent).toHaveLength(1);
            expect(sends.sent[0].connections).toEqual([
                { connectionId: "conn-this-tenant", endpoint: "wss://websockets.test" }
            ]);
        });

        it("sends nothing, and logs nothing, to a recipient connected only in another tenant", async () => {
            const { notify, connections, sends } = await setup();
            connections.connect("user-anna", "another-tenant", "conn-other-tenant");

            await expect(notify({ stepId: "plain", recipients: [ANNA] })).resolves.toBeUndefined();

            expect(connections.calls).toEqual([{ where: { identityId: "user-anna" } }]);
            expect(sends.sent).toEqual([]);
            expect(loggedErrors).toEqual([]);
        });

        it("sends nothing, and logs nothing, to a recipient with no connection", async () => {
            const { notify, sends } = await setup();

            await notify({ stepId: "plain", recipients: [ANNA] });

            expect(sends.sent).toEqual([]);
            expect(loggedErrors).toEqual([]);
        });

        it("sends nothing and logs once when there is no current tenant", async () => {
            const { notify, connections, sends } = await setup();
            connections.connect("user-anna", "root", "conn-anna");
            tenantFault.mode = "missing";

            await expect(
                notify({ stepId: null, recipients: [ANNA, BOB] })
            ).resolves.toBeUndefined();

            expect(connections.calls).toEqual([]);
            expect(sends.sent).toEqual([]);
            expect(loggedErrors).toHaveLength(1);
            expect(loggedErrors[0].message).toBe(WEBSOCKET_TEXT);
            expect(loggedErrors[0].fields).toEqual({ reviewId: "review-1", event: "approved" });
        });

        it("sends nothing and logs once when the tenant read throws", async () => {
            const { notify, connections, sends } = await setup();
            connections.connect("user-anna", "root", "conn-anna");
            tenantFault.mode = "throws";

            await expect(
                notify({ stepId: null, recipients: [ANNA, BOB] })
            ).resolves.toBeUndefined();

            expect(sends.sent).toEqual([]);
            expect(loggedErrors).toHaveLength(1);
            expect(loggedErrors[0].message).toBe(WEBSOCKET_TEXT);
            expect(loggedErrors[0].fields).toEqual({
                errorName: "Error",
                reviewId: "review-1",
                event: "approved"
            });
        });
    });

    describe("the websocket frame goes through the sender (R255)", () => {
        it("hands the sender the unique recipient ids, the event, the notification action and the R187 data, once", async () => {
            const sender = new RecordingReviewWebsocketSender();
            const { notify } = await setup({ sender });

            await notify({ stepId: "plain", recipients: [ANNA, BOB, ANNA] });

            expect(sender.calls).toEqual([
                {
                    reviewId: "review-1",
                    event: "approved",
                    recipientIds: ["user-anna", "user-bob"],
                    action: WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION,
                    data: {
                        event: "approved",
                        reviewId: "review-1",
                        stepId: "plain",
                        namespace: "cms.article",
                        targetId: "article-1",
                        targetRevisionId: "article-1#0001",
                        title: MESSAGE.title,
                        body: MESSAGE.body,
                        link: "content",
                        linkLabel: "Open content"
                    }
                }
            ]);
        });

        it("carries the link kind and label of the built message: content, and review details", async () => {
            const sender = new RecordingReviewWebsocketSender();
            const { notify } = await setup({ sender });

            await notify({ stepId: "plain", recipients: [ANNA] });
            await notify({ stepId: "plain", recipients: [ANNA], message: DETAILS_MESSAGE });

            const sent = sender.calls.map(call => call.data as WorkflowNotificationWebsocketData);
            expect(sent.map(data => [data.link, data.linkLabel])).toEqual([
                ["content", "Open content"],
                ["reviewDetails", "View review details"]
            ]);
        });

        it("does not call the sender without recipients", async () => {
            const sender = new RecordingReviewWebsocketSender();
            const { notify } = await setup({ sender });

            await notify({ recipients: [] });

            expect(sender.calls).toEqual([]);
        });

        it("survives a sender that rejects: logs it once with code and name only and still runs the transports", async () => {
            const sender = new RecordingReviewWebsocketSender();
            sender.mode = "throw";
            const { notify, chatB } = await setup({ sender });

            await expect(
                notify({ stepId: "editorial", recipients: [ANNA] })
            ).resolves.toBeUndefined();

            expect(loggedErrors.filter(item => item.message === WEBSOCKET_TEXT)).toEqual([
                {
                    message: WEBSOCKET_TEXT,
                    fields: { errorName: "Error", reviewId: "review-1", event: "approved" }
                }
            ]);
            expect(chatB.sent).toHaveLength(1);
        });
    });

    describe("transports (R186, R192, R194, R195)", () => {
        it("makes one lookup (for the read check) and no link call when the step has no transport", async () => {
            const { notify, users, adminUrl, link, tenantId, connections } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");

            await notify({ stepId: "plain" });

            expect(users.calls).toHaveLength(1);
            expect(adminUrl.calls).toBe(0);
            expect(link.paths).toEqual([]);
        });

        it("makes one lookup per notification and no link call when the step id is null or names no step", async () => {
            const { notify, users, adminUrl } = await setup();

            await notify({ stepId: null });
            await notify({ stepId: "no-such-step" });

            expect(users.calls).toHaveLength(2);
            expect(adminUrl.calls).toBe(0);
        });

        it("uses the channels of the step it is given (Review Focus 8)", async () => {
            const { notify, chat, chatB } = await setup();

            await notify({ stepId: "editorial" });

            expect(chat.sent).toEqual([]);
            expect(chatB.sent).toHaveLength(1);
        });

        it("calls each registered transport of the step once, in the step's order, and skips an unknown and a duplicate id", async () => {
            const { notify, chat, chatB, order } = await setup();

            await notify({ stepId: "legal" });

            expect(order).toEqual(["chat", "chat-b"]);
            expect(chat.sent).toHaveLength(1);
            expect(chatB.sent).toHaveLength(1);
            expect(loggedErrors).toEqual([
                {
                    message: UNKNOWN_TRANSPORT_TEXT,
                    fields: { reviewId: "review-1", stepId: "legal", transportId: "missing" }
                }
            ]);
        });

        it("sends the message shape of R190 to every transport, with the looked-up users and the link", async () => {
            const { notify, chat, users, tenantId } = await setup();

            await notify({ stepId: "legal" });

            expect(users.calls).toHaveLength(1);
            expect(users.calls[0].input).toEqual({ where: { id_in: ["user-anna", "user-bob"] } });
            expect(chat.sent).toEqual([
                {
                    users: [
                        { id: "user-anna", email: "user-anna@webiny.test", displayName: "Anna" },
                        { id: "user-bob", email: "user-bob@webiny.test", displayName: "Bob" }
                    ],
                    message: {
                        title: MESSAGE.subject,
                        body: MESSAGE.text,
                        url: `https://admin.example.com/cms/content-entries/article?id=article-1%230001&tenantId=${tenantId}`,
                        linkLabel: MESSAGE.linkLabel,
                        footer: MESSAGE.footer,
                        details: LEGAL_DETAILS
                    }
                }
            ]);
        });

        it("links a review details message to the content with the review id", async () => {
            const { notify, chatB, tenantId } = await setup();

            await notify({ stepId: "editorial", message: DETAILS_MESSAGE });

            expect(chatB.sent).toHaveLength(1);
            expect(chatB.sent[0].message).toMatchObject({
                url: `https://admin.example.com/cms/content-entries/article?id=article-1%230001&tenantId=${tenantId}&reviewId=review-1`,
                linkLabel: "View review details",
                footer: DETAILS_MESSAGE.footer
            });
            expect(chatB.sent[0].message.details).toMatchObject({
                stepNumber: 2,
                stepCount: 3,
                stepTitle: "Editorial review"
            });
        });

        it("builds the link once per notification, however many transports send it", async () => {
            const { notify, link, adminUrl } = await setup();

            await notify({ stepId: "legal" });

            expect(link.paths).toHaveLength(1);
            expect(adminUrl.calls).toBe(1);
        });

        it("builds at most one link per kind, however many deliveries use it", async () => {
            const { notify, link, adminUrl } = await setup();

            await notify({
                stepId: "legal",
                deliveries: [
                    { recipients: [ANNA], message: MESSAGE },
                    { recipients: [BOB], message: DETAILS_MESSAGE },
                    { recipients: [ANNA], message: { ...MESSAGE, title: "Another text" } }
                ]
            });

            expect(link.paths).toHaveLength(2);
            expect(adminUrl.calls).toBe(2);
        });

        it("passes url null to the transport and logs nothing itself when there is no admin host", async () => {
            const { notify, chatB, adminUrl } = await setup();
            adminUrl.url = null;

            await notify({ stepId: "editorial" });

            expect(chatB.sent).toHaveLength(1);
            expect(chatB.sent[0].message.url).toBeNull();
            expect(loggedErrors).toEqual([]);
        });

        it("sends no transport message when none of the recipients has a user", async () => {
            const { notify, chatB } = await setup();

            await notify({
                stepId: "editorial",
                recipients: [{ id: "user-unknown", displayName: "Api key" }]
            });

            expect(chatB.sent).toEqual([]);
            expect(loggedErrors).toEqual([]);
        });

        it("reaches the real e-mail transport and the mailer with the subject, the text and the link", async () => {
            const { notify, mailer, tenantId } = await setup();

            await notify({ review: createMailReview(), stepId: "legal" });

            expect(mailer.sent).toHaveLength(1);
            expect(mailer.sent[0]).toMatchObject({
                bcc: ["user-anna@webiny.test", "user-bob@webiny.test"],
                subject: "Approved: Article 1"
            });
            expect(mailer.sent[0].text).toContain("Every step approved this revision.");
            expect(mailer.sent[0].text).toContain(
                `Open content: https://admin.example.com/cms/content-entries/article?id=article-1%230001&tenantId=${tenantId}`
            );
        });
    });

    describe("deliveries (B2 design 8)", () => {
        const deliveries = (): ReviewNotifierService.Delivery[] => {
            return [
                { recipients: [ANNA], message: { ...MESSAGE, title: "First", subject: "S1" } },
                { recipients: [BOB], message: { ...MESSAGE, title: "Second", subject: "S2" } }
            ];
        };

        it("looks the users of every delivery up once, and sends one websocket call and one transport call per delivery", async () => {
            const sender = new RecordingReviewWebsocketSender();
            const { notify, users, chat, chatB, order } = await setup({ sender });

            await notify({ stepId: "legal", deliveries: deliveries() });

            expect(users.calls).toHaveLength(1);
            expect(users.calls[0].input).toEqual({ where: { id_in: ["user-anna", "user-bob"] } });
            expect(
                sender.calls.map(call => {
                    const data = call.data as WorkflowNotificationWebsocketData;
                    return { ids: call.recipientIds, title: data.title };
                })
            ).toEqual([
                { ids: ["user-anna"], title: "First" },
                { ids: ["user-bob"], title: "Second" }
            ]);
            expect(order).toEqual(["chat", "chat-b", "chat", "chat-b"]);
            expect(
                chat.sent.map(item => {
                    return {
                        ids: item.users.map(user => user.id),
                        title: item.message.title
                    };
                })
            ).toEqual([
                { ids: ["user-anna"], title: "S1" },
                { ids: ["user-bob"], title: "S2" }
            ]);
            expect(chatB.sent).toHaveLength(2);
        });

        it("skips a delivery with no recipients and one whose people have no user, on every channel", async () => {
            const sender = new RecordingReviewWebsocketSender();
            const { notify, chatB } = await setup({ sender });

            await notify({
                stepId: "editorial",
                deliveries: [
                    { recipients: [], message: MESSAGE },
                    {
                        recipients: [{ id: "user-unknown", displayName: "Api key" }],
                        message: MESSAGE
                    },
                    { recipients: [BOB], message: MESSAGE }
                ]
            });

            expect(sender.calls.map(call => call.recipientIds)).toEqual([["user-bob"]]);
            expect(chatB.sent.map(item => item.users.map(user => user.id))).toEqual([["user-bob"]]);
        });

        it("does nothing at all when no delivery has recipients", async () => {
            const sender = new RecordingReviewWebsocketSender();
            const { notify, users } = await setup({ sender });

            await notify({ deliveries: [{ recipients: [], message: MESSAGE }] });
            await notify({ deliveries: [] });

            expect(sender.calls).toEqual([]);
            expect(users.calls).toEqual([]);
        });

        it("a sender that rejects for one delivery does not stop the next", async () => {
            const sender = new RecordingReviewWebsocketSender();
            sender.mode = "throw";
            const { notify, chatB } = await setup({ sender });

            await expect(
                notify({ stepId: "editorial", deliveries: deliveries() })
            ).resolves.toBeUndefined();

            expect(sender.calls).toHaveLength(2);
            expect(loggedErrors.map(item => item.message)).toEqual([
                WEBSOCKET_TEXT,
                WEBSOCKET_TEXT
            ]);
            expect(chatB.sent).toHaveLength(2);
        });

        it("a transport that throws for one delivery still gets the next", async () => {
            const { notify, chatB } = await setup();
            chatB.mode = "throw";

            await expect(
                notify({ stepId: "editorial", deliveries: deliveries() })
            ).resolves.toBeUndefined();

            expect(chatB.sent).toHaveLength(2);
            expect(loggedErrors.map(item => item.message)).toEqual([
                TRANSPORT_TEXT,
                TRANSPORT_TEXT
            ]);
        });
    });

    describe("sinks (D6)", () => {
        it("gives every sink the deduplicated deliveries, without empty ones", async () => {
            const first = new RecordingSink();
            const second = new RecordingSink();
            const { notify } = await setup({ sinks: [first, second] });
            const review = createReview();

            await notify({
                review,
                stepId: "editorial",
                event: "poolReached",
                deliveries: [
                    { recipients: [ANNA, ANNA], message: MESSAGE },
                    { recipients: [], message: DETAILS_MESSAGE },
                    { recipients: [BOB], message: DETAILS_MESSAGE }
                ]
            });

            const expected: ReviewNotificationSink.Params[] = [
                {
                    review,
                    stepId: "editorial",
                    event: "poolReached",
                    deliveries: [
                        { recipients: [ANNA], message: MESSAGE },
                        { recipients: [BOB], message: DETAILS_MESSAGE }
                    ]
                }
            ];
            expect(first.received).toEqual(expected);
            expect(second.received).toEqual(expected);
        });

        it("calls no sink when no delivery has recipients", async () => {
            const sink = new RecordingSink();
            const { notify } = await setup({ sinks: [sink] });

            await notify({ deliveries: [{ recipients: [], message: MESSAGE }] });

            expect(sink.received).toEqual([]);
        });

        it("calls the sinks for a step without transports and for a review-level event", async () => {
            const sink = new RecordingSink();
            const { notify } = await setup({ sinks: [sink] });

            await notify({ stepId: "plain", event: "assigned", recipients: [ANNA] });
            await notify({ stepId: null, event: "cancelled", recipients: [BOB] });

            expect(sink.received.map(item => [item.stepId, item.event])).toEqual([
                ["plain", "assigned"],
                [null, "cancelled"]
            ]);
        });

        it("logs a sink that throws without its message; the other sinks and the transports still run", async () => {
            const broken = new RecordingSink();
            broken.mode = "throw";
            const sink = new RecordingSink();
            const { notify, chatB } = await setup({ sinks: [broken, sink] });

            await expect(
                notify({ stepId: "editorial", recipients: [ANNA] })
            ).resolves.toBeUndefined();

            expect(sink.received).toHaveLength(1);
            expect(chatB.sent).toHaveLength(1);
            expect(loggedErrors.map(item => item.message)).toEqual([SINK_TEXT]);
            expect(JSON.stringify(loggedErrors)).not.toContain(SECRET);
        });
    });

    describe("failures never fail the action (R87, R196, Review Focus 1)", () => {
        it("a throwing connection list for one recipient is logged once and the others still get their frame", async () => {
            const { notify, connections, sends, tenantId } = await setup();
            connections
                .connect("user-anna", tenantId, "conn-anna")
                .connect("user-bob", tenantId, "conn-bob");
            connections.mode = "throw";
            connections.onlyFor = "user-anna";
            connections.failureMessage = `The list crashed ${SECRET}.`;

            await expect(notify({ stepId: "plain" })).resolves.toBeUndefined();

            expect(sends.sent.map(frame => frame.connections[0].connectionId)).toEqual([
                "conn-bob"
            ]);
            expect(loggedErrors).toEqual([
                {
                    message: WEBSOCKET_TEXT,
                    fields: {
                        errorName: "Error",
                        errorMessage: `The list crashed ${SECRET}.`,
                        reviewId: "review-1",
                        event: "approved",
                        recipientId: "user-anna"
                    }
                }
            ]);
        });

        it("a failed connection list is logged once per recipient with the error code and name", async () => {
            const { notify, connections, sends, tenantId } = await setup();
            connections
                .connect("user-anna", tenantId, "conn-anna")
                .connect("user-bob", tenantId, "conn-bob");
            connections.mode = "fail";

            await expect(notify({ stepId: "plain" })).resolves.toBeUndefined();

            expect(sends.sent).toEqual([]);
            expect(loggedErrors.map(item => item.message)).toEqual([
                WEBSOCKET_TEXT,
                WEBSOCKET_TEXT
            ]);
            expect(loggedErrors.map(item => item.fields.recipientId)).toEqual([
                "user-anna",
                "user-bob"
            ]);
            expect(loggedErrors[0].fields).toMatchObject({
                errorCode: "Websocket/Service/Error",
                errorName: "Error",
                reviewId: "review-1",
                event: "approved"
            });
        });

        it("a throwing send for one recipient is logged once and the others still get their frame", async () => {
            const { notify, connections, sends, tenantId } = await setup();
            connections
                .connect("user-anna", tenantId, "conn-anna")
                .connect("user-bob", tenantId, "conn-bob");
            sends.mode = "throw";
            sends.onlyFor = "conn-anna";

            await expect(notify({ stepId: "plain" })).resolves.toBeUndefined();

            expect(sends.sent.map(frame => frame.connections[0].connectionId)).toEqual([
                "conn-anna",
                "conn-bob"
            ]);
            expect(loggedErrors).toHaveLength(1);
            expect(loggedErrors[0].message).toBe(WEBSOCKET_TEXT);
            expect(loggedErrors[0].fields).toMatchObject({ recipientId: "user-anna" });
        });

        it("a failed send is logged once per recipient", async () => {
            const { notify, connections, tenantId, sends } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");
            sends.mode = "fail";

            await expect(notify({ stepId: "plain", recipients: [ANNA] })).resolves.toBeUndefined();

            expect(loggedErrors).toHaveLength(1);
            expect(loggedErrors[0].message).toBe(WEBSOCKET_TEXT);
            expect(loggedErrors[0].fields).toMatchObject({
                errorCode: "Websocket/Service/Error",
                recipientId: "user-anna"
            });
        });

        it("a failed websocket does not stop the transports", async () => {
            const { notify, connections, tenantId, sends, chatB } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");
            sends.mode = "throw";

            await expect(notify({ stepId: "editorial" })).resolves.toBeUndefined();

            expect(chatB.sent).toHaveLength(1);
            expect(loggedErrors.map(item => item.message)).toEqual([WEBSOCKET_TEXT]);
        });

        it("a failed user lookup is logged once with code and name only, and nothing goes out", async () => {
            const { notify, connections, tenantId, sends, users, chat, chatB } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");
            users.failuresLeft = 1;

            await expect(notify({ stepId: "legal", recipients: [ANNA] })).resolves.toBeUndefined();

            expect(sends.sent).toEqual([]);
            expect(chat.sent).toEqual([]);
            expect(chatB.sent).toEqual([]);
            expect(loggedErrors).toEqual([
                {
                    message: LOOKUP_TEXT,
                    fields: {
                        errorCode: "Workflows/Workflow/Persistence",
                        errorName: "Error",
                        reviewId: "review-1"
                    }
                }
            ]);
        });

        it("a throwing user lookup is logged once with code and name only, never the message", async () => {
            const { notify, connections, tenantId, sends, chatB } = await setup({
                users: new ThrowingListUsers()
            });
            connections.connect("user-anna", tenantId, "conn-anna");

            await expect(
                notify({ stepId: "editorial", recipients: [ANNA] })
            ).resolves.toBeUndefined();

            expect(sends.sent).toEqual([]);
            expect(chatB.sent).toEqual([]);
            expect(loggedErrors).toHaveLength(1);
            expect(loggedErrors[0].message).toBe(LOOKUP_TEXT);
            expect(JSON.stringify(loggedErrors)).not.toContain(SECRET);
            expect(JSON.stringify(loggedErrors)).not.toContain("anna@webiny.test");
        });

        it("a recipient service that rejects is logged as a failed lookup", async () => {
            const { notify, connections, tenantId, sends, chatB } = await setup({
                recipients: new ThrowingRecipientService()
            });
            connections.connect("user-anna", tenantId, "conn-anna");

            await expect(
                notify({ stepId: "editorial", recipients: [ANNA] })
            ).resolves.toBeUndefined();

            expect(sends.sent).toEqual([]);
            expect(chatB.sent).toEqual([]);
            expect(loggedErrors).toHaveLength(1);
            expect(loggedErrors[0].message).toBe(LOOKUP_TEXT);
            expect(JSON.stringify(loggedErrors)).not.toContain(SECRET);
        });

        it("a throwing transport is logged once with code and name only and the other transport still sends", async () => {
            const { notify, chat, chatB } = await setup();
            chat.mode = "throw";
            chat.failureMessage = `The transport crashed ${SECRET}.`;

            await expect(notify({ stepId: "legal" })).resolves.toBeUndefined();

            expect(chatB.sent).toHaveLength(1);
            expect(loggedErrors.filter(item => item.message === TRANSPORT_TEXT)).toEqual([
                {
                    message: TRANSPORT_TEXT,
                    fields: {
                        transportId: "chat",
                        errorCode: "TRANSPORT_FAILED",
                        errorName: "Error",
                        reviewId: "review-1",
                        event: "approved"
                    }
                }
            ]);
            expect(JSON.stringify(loggedErrors)).not.toContain(SECRET);
        });

        it("a failing admin host lookup is logged once by the link service and the transport still sends without a link", async () => {
            const { notify, adminUrl, chatB } = await setup();
            adminUrl.mode = "throw";

            await expect(notify({ stepId: "editorial" })).resolves.toBeUndefined();

            expect(chatB.sent).toHaveLength(1);
            expect(chatB.sent[0].message.url).toBeNull();
            expect(loggedErrors).toHaveLength(1);
            expect(loggedErrors[0].message).toBe(LINK_TEXT);
        });

        it("a throwing tenant read in the link is logged once by the link service and the mail goes without a link", async () => {
            const { notify, connections, chatB } = await setup();
            connections.connect("user-anna", "root", "conn-anna");
            tenantFault.mode = "throws";

            await expect(notify({ stepId: "editorial" })).resolves.toBeUndefined();

            expect(chatB.sent).toHaveLength(1);
            expect(chatB.sent[0].message.url).toBeNull();
            // The websocket sender reads the tenant too, and logs its own failure.
            expect(loggedErrors.filter(item => item.message === LINK_TEXT)).toHaveLength(1);
            expect(loggedErrors.map(item => item.message)).toEqual([WEBSOCKET_TEXT, LINK_TEXT]);
        });

        it("a link service that rejects is caught, logged once, and the websocket already went out", async () => {
            const { notify, connections, tenantId, sends, chatB } = await setup({
                link: new ThrowingLinkService()
            });
            connections.connect("user-anna", tenantId, "conn-anna");

            await expect(
                notify({ stepId: "editorial", recipients: [ANNA] })
            ).resolves.toBeUndefined();

            expect(sends.sent).toHaveLength(1);
            expect(chatB.sent).toEqual([]);
            expect(loggedErrors.map(item => item.message)).toEqual([TRANSPORT_TEXT]);
        });

        it("a failing mailer behind the e-mail transport is logged by the transport and the websocket still went out", async () => {
            const { notify, mailer, connections, tenantId, sends } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");
            mailer.failOn = [0];
            mailer.failureMessage = `SMTP refused anna@webiny.test ${SECRET}.`;

            await expect(
                notify({ review: createMailReview(), stepId: "legal", recipients: [ANNA] })
            ).resolves.toBeUndefined();

            expect(sends.sent).toHaveLength(1);
            expect(mailer.sent).toHaveLength(1);
            expect(loggedErrors).toHaveLength(1);
            expect(loggedErrors[0].message).toBe("Could not send a workflow notification e-mail.");
            expect(JSON.stringify(loggedErrors)).not.toContain(SECRET);
            expect(JSON.stringify(loggedErrors)).not.toContain("anna@webiny.test");
        });

        it("a throwing mailer behind the e-mail transport resolves", async () => {
            const { notify, mailer } = await setup();
            mailer.throwOn = [0];

            await expect(
                notify({ review: createMailReview(), stepId: "legal" })
            ).resolves.toBeUndefined();

            expect(loggedErrors.map(item => item.message)).toEqual([
                "Could not send a workflow notification e-mail."
            ]);
        });
    });

    describe("raw error text never reaches a message (R146 mirror, Review Focus 4)", () => {
        it("a failing mailer, websocket, lookup and transport leave the secret in no sent message", async () => {
            const { notify, connections, tenantId, sends, chat, chatB, mailer, users } =
                await setup();
            connections.connect("user-anna", tenantId, "conn-anna");
            connections.connect("user-bob", tenantId, "conn-bob");
            sends.mode = "throw";
            sends.onlyFor = "conn-anna";
            sends.failureMessage = `The send crashed ${SECRET}.`;
            chat.mode = "throw";
            chat.failureMessage = `The transport crashed ${SECRET}.`;
            mailer.failOn = [0];
            mailer.failureMessage = `SMTP refused ${SECRET}.`;

            await notify({ stepId: "legal" });
            await notify({ review: createMailReview(), stepId: "legal" });
            // The third notification fails at the user lookup, before anything goes out.
            users.throwsLeft = 1;
            users.throwMessage = `The user lookup crashed ${SECRET}.`;
            await notify({ review: createMailReview(), stepId: "legal" });

            expect(users.calls).toHaveLength(3);
            expect(users.throwsLeft).toBe(0);
            expect(mailer.sent).toHaveLength(1);
            const sentTexts = JSON.stringify([sends.sent, chat.sent, chatB.sent, mailer.sent]);
            expect(sentTexts).not.toContain(SECRET);
            expect(loggedErrors.map(item => item.message)).toEqual([
                WEBSOCKET_TEXT,
                UNKNOWN_TRANSPORT_TEXT,
                TRANSPORT_TEXT,
                WEBSOCKET_TEXT,
                MAIL_TEXT,
                LOOKUP_TEXT
            ]);
        });

        it("the websocket error message is in the log, the lookup and transport messages are not (R196)", async () => {
            const { notify, connections, tenantId, sends, chat } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");
            sends.mode = "throw";
            sends.failureMessage = `The send crashed ${SECRET}.`;
            chat.mode = "throw";
            chat.failureMessage = `The transport crashed ${SECRET}.`;

            await notify({ stepId: "legal", recipients: [ANNA] });

            const websocketLogs = loggedErrors.filter(item => item.message === WEBSOCKET_TEXT);
            const transportLogs = loggedErrors.filter(item => item.message === TRANSPORT_TEXT);
            expect(JSON.stringify(websocketLogs)).toContain(SECRET);
            expect(JSON.stringify(transportLogs)).not.toContain(SECRET);
        });
    });

    describe("only recipients who can read the content are told", () => {
        it("leaves a recipient who cannot read out of the websocket, the transports and the sinks", async () => {
            const sink = new RecordingSink();
            const { notify, connections, sends, chatB, tenantId } = await setup({ sinks: [sink] });
            readableUsers.delete("user-bob");
            connections
                .connect("user-anna", tenantId, "conn-anna")
                .connect("user-bob", tenantId, "conn-bob");

            await notify({ stepId: "editorial", recipients: [ANNA, BOB] });

            expect(sends.sent.map(frame => frame.connections[0].connectionId)).toEqual([
                "conn-anna"
            ]);
            expect(chatB.sent.map(item => item.users.map(user => user.id))).toEqual([
                ["user-anna"]
            ]);
            expect(sink.received.map(item => item.deliveries)).toEqual([
                [{ recipients: [ANNA], message: MESSAGE }]
            ]);
            expect(loggedErrors).toEqual([]);
        });

        it("drops a delivery whose recipients all cannot read", async () => {
            const sink = new RecordingSink();
            const sender = new RecordingReviewWebsocketSender();
            const { notify, chat } = await setup({ sinks: [sink], sender });
            readableUsers.delete("user-bob");

            await notify({
                stepId: "legal",
                deliveries: [
                    { recipients: [ANNA], message: { ...MESSAGE, subject: "S1" } },
                    { recipients: [BOB], message: { ...MESSAGE, subject: "S2" } }
                ]
            });

            expect(sender.calls.map(call => call.recipientIds)).toEqual([["user-anna"]]);
            expect(chat.sent.map(item => item.message.title)).toEqual(["S1"]);
            expect(sink.received[0].deliveries.map(item => item.recipients)).toEqual([[ANNA]]);
        });

        it("tells nobody when no recipient can read", async () => {
            const sink = new RecordingSink();
            const { notify, connections, sends, chat, tenantId } = await setup({ sinks: [sink] });
            readableUsers.clear();
            connections.connect("user-anna", tenantId, "conn-anna");

            await notify({ stepId: "legal", recipients: [ANNA, BOB] });

            expect(connections.calls).toEqual([]);
            expect(sends.sent).toEqual([]);
            expect(chat.sent).toEqual([]);
            expect(sink.received).toEqual([]);
            expect(loggedErrors).toEqual([]);
        });

        it("tells a user who can read only through a team grant", async () => {
            const tara: NotificationRecipientService.Recipient = {
                id: "user-tara",
                displayName: "Tara"
            };
            const directory: FakeUser[] = [{ ...tara, teams: ["team-folder"] }];
            const { notify, connections, sends, chatB, tenantId } = await setup({ directory });
            readableTeams.add("team-folder");
            connections.connect("user-tara", tenantId, "conn-tara");

            await notify({ stepId: "editorial", recipients: [tara] });

            expect(readableUsers.has("user-tara")).toBe(false);
            expect(sends.sent).toHaveLength(1);
            expect(chatB.sent.map(item => item.users)).toEqual([
                [{ id: "user-tara", email: "user-tara@webiny.test", displayName: "Tara" }]
            ]);
        });

        it("looks the users of every delivery up once and checks them in one call, against the review's target revision", async () => {
            const { notify, users } = await setup();

            await notify({
                stepId: "legal",
                deliveries: [
                    { recipients: [ANNA], message: MESSAGE },
                    { recipients: [BOB, ANNA], message: MESSAGE }
                ]
            });

            expect(users.calls).toHaveLength(1);
            expect(users.calls[0].input).toEqual({ where: { id_in: ["user-anna", "user-bob"] } });
            expect(readAccessCalls).toEqual([
                {
                    model: "cms.article",
                    read: {
                        type: "target",
                        targetId: "article-1",
                        targetRevisionId: "article-1#0001"
                    },
                    userIds: ["user-anna", "user-bob"]
                }
            ]);
        });

        it("tells nobody and logs once when no read access adapter answers for the namespace", async () => {
            const { notify, connections, sends, chat, users, tenantId } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");
            const review = createReview();
            review.model = "cms.unknown";

            await expect(
                notify({ review, stepId: "legal", recipients: [ANNA] })
            ).resolves.toBeUndefined();

            expect(users.calls).toEqual([]);
            expect(sends.sent).toEqual([]);
            expect(chat.sent).toEqual([]);
            expect(loggedErrors).toEqual([
                { message: NO_ADAPTER_TEXT, fields: { reviewId: "review-1", model: "cms.unknown" } }
            ]);
        });

        it("tells nobody and logs code and name only when the read check throws", async () => {
            const { notify, connections, sends, chat, tenantId } = await setup();
            connections.connect("user-anna", tenantId, "conn-anna");
            throwingReadChecks.add("user-bob");

            await expect(
                notify({ stepId: "legal", recipients: [ANNA, BOB] })
            ).resolves.toBeUndefined();

            expect(sends.sent).toEqual([]);
            expect(chat.sent).toEqual([]);
            expect(loggedErrors).toEqual([
                {
                    message: READ_CHECK_TEXT,
                    fields: { errorCode: undefined, errorName: "Error", reviewId: "review-1" }
                }
            ]);
        });

        it("tells nobody and logs code and name only when a read filter rejects", async () => {
            const { notify, connections, sends, chat, tenantId } = await setup({
                readFilter: new ThrowingReadFilter()
            });
            connections.connect("user-anna", tenantId, "conn-anna");

            await expect(notify({ stepId: "legal", recipients: [ANNA] })).resolves.toBeUndefined();

            expect(sends.sent).toEqual([]);
            expect(chat.sent).toEqual([]);
            expect(loggedErrors).toEqual([
                {
                    message: READ_CHECK_TEXT,
                    fields: {
                        errorCode: undefined,
                        errorName: "Error",
                        reviewId: "review-1",
                        event: "approved"
                    }
                }
            ]);
            expect(JSON.stringify(loggedErrors)).not.toContain(SECRET);
        });
    });

    describe("fan-out (R197, A65, Review Focus 9)", () => {
        it("sends 25 frames with at most 10 connection lists and 10 sends in flight", async () => {
            const recipients: NotificationRecipientService.Recipient[] = Array.from(
                { length: 25 },
                (_, index) => ({
                    id: `user-${index}`,
                    displayName: `User ${index}`
                })
            );
            const directory: FakeUser[] = recipients.map(recipient => {
                return { ...recipient, teams: [] };
            });
            for (const recipient of recipients) {
                readableUsers.add(recipient.id);
            }
            const { notify, connections, sends, tenantId } = await setup({ directory });
            for (const recipient of recipients) {
                connections.connect(recipient.id, tenantId, `conn-${recipient.id}`);
            }
            connections.holdMs = 5;
            sends.holdMs = 5;

            await notify({ stepId: "plain", recipients });

            expect(sends.sent).toHaveLength(25);
            expect(new Set(sends.sent.map(frame => frame.connections[0].connectionId)).size).toBe(
                25
            );
            expect(connections.maxInFlight).toBe(10);
            expect(sends.maxInFlight).toBe(10);
        });
    });
});
