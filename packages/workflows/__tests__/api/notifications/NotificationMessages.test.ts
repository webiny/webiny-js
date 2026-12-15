import { describe, expect, it } from "vitest";
import type { NotificationMessage } from "~/api/domain/notifications/types.js";
import { NotificationMessages } from "~/api/domain/notifications/NotificationMessages.js";
import { NOTIFICATION_COMMENT_MAX_LENGTH } from "~/api/domain/notifications/constants.js";
import { ReviewActiveOnTrashError } from "~/api/domain/review/errors.js";
import type { AssignmentSource } from "~/api/domain/assignment/types.js";
import { createNotificationReview } from "~tests/api/__helpers/notificationReviews.js";
import { requester } from "~tests/api/__helpers/fixtures.js";

const CONTENT = "Launch page";
const REVIEWER_FOOTER =
    "You get this e-mail because you review this step and it notifies by e-mail.";
const REQUESTER_FOOTER = "You get this e-mail because you requested this review.";
const PREVIOUS_REVIEWER_FOOTER = "You get this e-mail because you owned this step.";
const STEP = "Legal review";

const clampedCommentOf = (comment: string): string => {
    const { text } = NotificationMessages.rejected({
        contentTitle: CONTENT,
        stepTitle: STEP,
        decider: "Rob",
        comment
    });
    const prefix = `Rob rejected this revision at ${STEP}: “`;
    const suffix = "”. Create a new revision, fix it and request a new review.";
    return text.slice(prefix.length, text.length - suffix.length);
};

describe("NotificationMessages.poolReached (R189)", () => {
    it("names the teams of the pool", () => {
        const message = NotificationMessages.poolReached({
            contentTitle: CONTENT,
            stepTitle: STEP,
            requester: "Rita Requester",
            teamNames: "Legal and Marketing"
        });

        expect(message.title).toBe("“Launch page” is waiting in the Legal and Marketing team pool");
        expect(message.text).toBe(
            "“Legal review” is waiting in the Legal and Marketing team pool. Anyone in the team can start it."
        );
        expect(message.subject).toBe("Team pool: Launch page (Legal review)");
    });

    it.each([null, ""])("says `the team pool` without team names (%j)", teamNames => {
        const message = NotificationMessages.poolReached({
            contentTitle: CONTENT,
            stepTitle: STEP,
            requester: "Rita Requester",
            teamNames
        });

        expect(message).toEqual({
            title: "“Launch page” is waiting in the team pool",
            body: "Legal review · requested by Rita Requester",
            subject: "Team pool: Launch page (Legal review)",
            text: "“Legal review” is waiting in the team pool. Anyone in the team can start it.",
            linkLabel: "Open content",
            link: "content",
            footer: REVIEWER_FOOTER
        });
    });
});

describe("NotificationMessages.assigned (R189)", () => {
    it("builds the reached text with the resolved reason", () => {
        const message = NotificationMessages.assigned({
            contentTitle: CONTENT,
            stepTitle: STEP,
            reason: "picked by Rita Requester",
            reassignedBy: null
        });

        expect(message).toEqual({
            title: "You’re reviewing “Launch page”",
            body: "Legal review · picked by Rita Requester",
            subject: "You’re reviewing: Launch page (Legal review)",
            text: "You are the owner of Legal review. Open the content to approve or reject it.",
            linkLabel: "Open content",
            link: "content",
            footer: REVIEWER_FOOTER
        });
    });

    it("builds the reassign variant for the new owner, ignoring the reason", () => {
        const message = NotificationMessages.assigned({
            contentTitle: CONTENT,
            stepTitle: STEP,
            reason: "assigned by round-robin",
            reassignedBy: "Eddie Editor"
        });

        expect(message).toEqual({
            title: "You’re reviewing “Launch page”",
            body: "Legal review · reassigned to you by Eddie Editor",
            subject: "You’re reviewing: Launch page (Legal review)",
            text: "You are the owner of Legal review. Open the content to approve or reject it.",
            linkLabel: "Open content",
            link: "content",
            footer: REVIEWER_FOOTER
        });
    });

    it("falls back to 'assigned to you' without a reason", () => {
        const message = NotificationMessages.assigned({
            contentTitle: CONTENT,
            stepTitle: STEP,
            reason: null,
            reassignedBy: null
        });

        expect(message.body).toBe("Legal review · assigned to you");
    });
});

describe("NotificationMessages.reassigned (R189)", () => {
    it("builds the old owner's text", () => {
        const message = NotificationMessages.reassigned({
            contentTitle: CONTENT,
            stepTitle: STEP,
            operator: "Eddie Editor",
            newOwner: "Rob Reviewer"
        });

        expect(message).toEqual({
            title: "“Launch page” was reassigned to Rob Reviewer",
            body: "Legal review · reassigned by Eddie Editor. You no longer own this step.",
            subject: "Reassigned: Launch page (Legal review)",
            text: "Eddie Editor reassigned this step to Rob Reviewer. You don’t need to review it any more.",
            linkLabel: "View review details",
            link: "reviewDetails",
            footer: PREVIOUS_REVIEWER_FOOTER
        });
    });
});

describe("NotificationMessages.takenOver (D111, R189)", () => {
    it("builds the previous owner's text", () => {
        const message = NotificationMessages.takenOver({
            contentTitle: CONTENT,
            stepTitle: STEP,
            taker: "Olga Reviewer"
        });

        expect(message).toEqual({
            title: "Olga Reviewer took over Legal review on “Launch page”.",
            body: "You no longer own this step.",
            subject: "Taken over: Launch page (Legal review)",
            text: "Olga Reviewer took over Legal review on “Launch page”. You don’t need to review it any more.",
            linkLabel: "Open content",
            link: "content",
            footer: PREVIOUS_REVIEWER_FOOTER
        });
    });
});

describe("NotificationMessages.approved (R189)", () => {
    it("builds the requester's text", () => {
        const message = NotificationMessages.approved({ contentTitle: CONTENT });

        expect(message).toEqual({
            title: "“Launch page” was approved",
            body: "All steps approved. It’s ready to publish.",
            subject: "Approved: Launch page",
            text: "Every step approved this revision. It’s ready to publish.",
            linkLabel: "Open content",
            link: "content",
            footer: REQUESTER_FOOTER
        });
    });
});

describe("NotificationMessages.rejected (D100, D107, R189)", () => {
    it("builds one text with the comment", () => {
        const message = NotificationMessages.rejected({
            contentTitle: CONTENT,
            stepTitle: STEP,
            decider: "Rob Reviewer",
            comment: "The hero image is missing alt text."
        });

        expect(message).toEqual({
            title: "“Launch page” was rejected at Legal review",
            body: "Rob Reviewer: “The hero image is missing alt text.”. Create a new revision to fix it.",
            subject: "Rejected: Launch page (Legal review)",
            text: "Rob Reviewer rejected this revision at Legal review: “The hero image is missing alt text.”. Create a new revision, fix it and request a new review.",
            linkLabel: "Open content",
            link: "content",
            footer: REQUESTER_FOOTER
        });
    });

    it("names an AI decider by what the caller passed (the step title, D107)", () => {
        const message = NotificationMessages.rejected({
            contentTitle: CONTENT,
            stepTitle: "Brand check",
            decider: "Brand check",
            comment: "The tone is off."
        });

        expect(message.body).toBe(
            "Brand check: “The tone is off.”. Create a new revision to fix it."
        );
    });

    it("words a rejection without a comment as one line when the decider is the step (D126)", () => {
        const message = NotificationMessages.rejected({
            contentTitle: CONTENT,
            stepTitle: "AI tone check",
            decider: "AI tone check",
            comment: null
        });

        expect(message.title).toBe("“Launch page” was rejected at AI tone check");
        expect(message.subject).toBe("Rejected: Launch page (AI tone check)");
        expect(message.body).toBe(
            "Rejected at AI tone check. Create a new revision to fix it, then request a new review."
        );
        expect(message.text).toBe(
            "Rejected at AI tone check. Create a new revision to fix it, then request a new review."
        );
    });

    it("names the person in a rejection without a comment (D126)", () => {
        const message = NotificationMessages.rejected({
            contentTitle: CONTENT,
            stepTitle: "Legal sign-off",
            decider: "Ana Kovač",
            comment: null
        });

        expect(message.body).toBe(
            "Rejected at Legal sign-off by Ana Kovač. Create a new revision to fix it, then request a new review."
        );
        expect(message.text).toBe(
            "Rejected at Legal sign-off by Ana Kovač. Create a new revision to fix it, then request a new review."
        );
    });

    it("treats a blank comment like null", () => {
        const message = NotificationMessages.rejected({
            contentTitle: CONTENT,
            stepTitle: "Legal sign-off",
            decider: "Ana Kovač",
            comment: "  \n "
        });

        expect(message.body).toBe(
            "Rejected at Legal sign-off by Ana Kovač. Create a new revision to fix it, then request a new review."
        );
        expect(message.text).toBe(
            "Rejected at Legal sign-off by Ana Kovač. Create a new revision to fix it, then request a new review."
        );
    });

    it("clamps the comment the same way in the in-app and the transport text", () => {
        const long = "x".repeat(NOTIFICATION_COMMENT_MAX_LENGTH + 100);
        const clamped = `${"x".repeat(NOTIFICATION_COMMENT_MAX_LENGTH - 1)}…`;

        const message = NotificationMessages.rejected({
            contentTitle: CONTENT,
            stepTitle: STEP,
            decider: "Rob Reviewer",
            comment: long
        });

        expect(message.body).toContain(`“${clamped}”`);
        expect(message.text).toContain(`“${clamped}”`);
        expect(message.body).not.toContain(long);
        expect(message.text).not.toContain(long);
    });
});

describe("NotificationMessages.failed (R146, R189)", () => {
    it("builds the requester's text from the fixed reason", () => {
        const message = NotificationMessages.failed({
            contentTitle: CONTENT,
            stepTitle: "Check links",
            reason: "The automation could not be started."
        });

        expect(message).toEqual({
            title: "Check links failed on “Launch page”",
            body: "The automation could not be started. You can restart the step.",
            subject: "Step failed: Launch page (Check links)",
            text: "Check links hit a technical error: The automation could not be started. The review is paused at this step until it is restarted.",
            linkLabel: "View review details",
            link: "reviewDetails",
            footer: REQUESTER_FOOTER
        });
    });
});

describe("NotificationMessages.cancelled (D134, R189)", () => {
    it("builds the normal cancel text for a null reason", () => {
        const message = NotificationMessages.cancelled({
            contentTitle: CONTENT,
            stepTitle: STEP,
            canceller: "Rita Requester",
            reason: null
        });

        expect(message).toEqual({
            title: "The review of “Launch page” was cancelled",
            body: "Cancelled by Rita Requester. You no longer need to review Legal review.",
            subject: "Review cancelled: Launch page",
            text: "Rita Requester cancelled this review. You don’t need to review Legal review any more.",
            linkLabel: "Open content",
            link: "content",
            footer: PREVIOUS_REVIEWER_FOOTER
        });
    });

    it("builds the trashed text for the content trashed reason", () => {
        const message = NotificationMessages.cancelled({
            contentTitle: CONTENT,
            stepTitle: STEP,
            canceller: "Rita Requester",
            reason: ReviewActiveOnTrashError.CANCEL_REASON_TRASHED
        });

        expect(message).toEqual({
            title: "The review of “Launch page” was cancelled",
            body: "The content was moved to the trash. You no longer need to review Legal review.",
            subject: "Review cancelled: Launch page",
            text: "The content was moved to the trash, so this review was cancelled. You don’t need to review Legal review any more.",
            linkLabel: "Open content",
            link: "content",
            footer: PREVIOUS_REVIEWER_FOOTER
        });
    });

    it("builds the deleted text for the content deleted reason", () => {
        const message = NotificationMessages.cancelled({
            contentTitle: CONTENT,
            stepTitle: STEP,
            canceller: "Rita Requester",
            reason: ReviewActiveOnTrashError.CANCEL_REASON_DELETED
        });

        expect(message).toEqual({
            title: "The review of “Launch page” was cancelled",
            body: "The content was deleted. You no longer need to review Legal review.",
            subject: "Review cancelled: Launch page",
            text: "The content was deleted, so this review was cancelled. You don’t need to review Legal review any more.",
            linkLabel: "Open content",
            link: "content",
            footer: PREVIOUS_REVIEWER_FOOTER
        });
    });

    it("falls back to the normal text for an unknown reason and never prints it (R146 mirror)", () => {
        const message = NotificationMessages.cancelled({
            contentTitle: CONTENT,
            stepTitle: STEP,
            canceller: "Rita Requester",
            reason: "SECRET internal reason"
        });

        expect(message.body).toBe(
            "Cancelled by Rita Requester. You no longer need to review Legal review."
        );
        expect(JSON.stringify(message)).not.toContain("SECRET");
    });
});

describe("NotificationMessages.assignmentReason (R189a)", () => {
    it.each<[AssignmentSource | null | undefined, string]>([
        ["picked", "picked by Rita Requester"],
        ["rule", "assigned by a routing rule"],
        ["roundRobin", "assigned by round-robin"],
        ["leastLoaded", "assigned by least-loaded"],
        ["pool", "assigned to you"],
        ["poolStart", "assigned to you"],
        ["takeOver", "assigned to you"],
        ["reassign", "assigned to you"],
        [null, "assigned to you"],
        [undefined, "assigned to you"]
    ])("maps %s to %s", (source, expected) => {
        expect(NotificationMessages.assignmentReason(source, "Rita Requester")).toBe(expected);
    });
});

describe("message content (R189, R200)", () => {
    const messages = (): NotificationMessage[] => {
        return [
            NotificationMessages.poolReached({
                contentTitle: "<T>",
                stepTitle: "<S>",
                requester: "<R>",
                teamNames: "<N>"
            }),
            NotificationMessages.assigned({
                contentTitle: "<T>",
                stepTitle: "<S>",
                reason: "<reason>",
                reassignedBy: null
            }),
            NotificationMessages.assigned({
                contentTitle: "<T>",
                stepTitle: "<S>",
                reason: null,
                reassignedBy: "<O>"
            }),
            NotificationMessages.reassigned({
                contentTitle: "<T>",
                stepTitle: "<S>",
                operator: "<O>",
                newOwner: "<N>"
            }),
            NotificationMessages.takenOver({ contentTitle: "<T>", stepTitle: "<S>", taker: "<K>" }),
            NotificationMessages.approved({ contentTitle: "<T>" }),
            NotificationMessages.rejected({
                contentTitle: "<T>",
                stepTitle: "<S>",
                decider: "<D>",
                comment: "<C>"
            }),
            NotificationMessages.failed({ contentTitle: "<T>", stepTitle: "<S>", reason: "<F>." }),
            NotificationMessages.cancelled({
                contentTitle: "<T>",
                stepTitle: "<S>",
                canceller: "<X>",
                reason: null
            })
        ];
    };

    it("has exactly the contract fields, and a link label that matches the link", () => {
        for (const message of messages()) {
            expect(Object.keys(message).sort()).toEqual([
                "body",
                "footer",
                "link",
                "linkLabel",
                "subject",
                "text",
                "title"
            ]);
            expect(message.linkLabel).toBe(
                message.link === "reviewDetails" ? "View review details" : "Open content"
            );
        }
    });

    it("links to the review details only for the previous owner of a reassigned step and a failed step", () => {
        const links = messages().map(message => message.link);

        expect(links).toEqual([
            "content",
            "content",
            "content",
            "reviewDetails",
            "content",
            "content",
            "content",
            "reviewDetails",
            "content"
        ]);
    });

    it("tells reviewers, requesters and previous owners why they get the e-mail", () => {
        const footers = messages().map(message => message.footer);

        expect(footers).toEqual([
            REVIEWER_FOOTER,
            REVIEWER_FOOTER,
            REVIEWER_FOOTER,
            PREVIOUS_REVIEWER_FOOTER,
            PREVIOUS_REVIEWER_FOOTER,
            REQUESTER_FOOTER,
            REQUESTER_FOOTER,
            REQUESTER_FOOTER,
            PREVIOUS_REVIEWER_FOOTER
        ]);
    });

    it("passes markup, quotes and newlines through unescaped (the transport escapes)", () => {
        const message = NotificationMessages.rejected({
            contentTitle: "<script>alert(1)</script>",
            stepTitle: 'Step "one"',
            decider: "Rob & Co",
            comment: "Line one\nLine two"
        });

        expect(message.title).toBe('“<script>alert(1)</script>” was rejected at Step "one"');
        expect(message.body).toContain("Rob & Co: “Line one\nLine two”");
    });

    it("never holds an unresolved placeholder", () => {
        for (const message of messages()) {
            for (const value of Object.values(message)) {
                expect(value).not.toContain("undefined");
                expect(value).not.toContain("null");
                expect(value).not.toContain("[object");
                expect(value).not.toContain("{");
            }
        }
    });
});

describe("NotificationMessages.toSingleLine (R193)", () => {
    it("turns CR, LF and CRLF into single spaces", () => {
        expect(NotificationMessages.toSingleLine("Rejected: A\r\nBcc: evil@webiny.test")).toBe(
            "Rejected: A Bcc: evil@webiny.test"
        );
        expect(NotificationMessages.toSingleLine("a\nb\rc")).toBe("a b c");
    });

    it("collapses runs of whitespace and trims", () => {
        expect(NotificationMessages.toSingleLine("  Review   of \t\t the \n\n page  ")).toBe(
            "Review of the page"
        );
    });

    it("leaves a one-line text unchanged", () => {
        expect(NotificationMessages.toSingleLine("Approved: Home page")).toBe(
            "Approved: Home page"
        );
        expect(NotificationMessages.toSingleLine("")).toBe("");
    });
});

describe("NotificationMessages.joinTeamNames", () => {
    it.each([
        { names: [], expected: "" },
        { names: ["Legal"], expected: "Legal" },
        { names: ["Legal", "Marketing"], expected: "Legal and Marketing" },
        { names: ["Legal", "Marketing", "Design"], expected: "Legal, Marketing and 1 more" },
        { names: ["A", "B", "C", "D"], expected: "A, B and 2 more" }
    ])("joins $names as `$expected`", ({ names, expected }) => {
        expect(NotificationMessages.joinTeamNames(names)).toBe(expected);
    });

    it("trims names and leaves blank ones out", () => {
        expect(NotificationMessages.joinTeamNames(["  Legal ", "", "   ", "Marketing"])).toBe(
            "Legal and Marketing"
        );
    });

    it("keeps the given order", () => {
        expect(NotificationMessages.joinTeamNames(["Marketing", "Legal"])).toBe(
            "Marketing and Legal"
        );
    });

    it("counts only the non-blank names past the first two", () => {
        expect(
            NotificationMessages.joinTeamNames(["Legal", " ", "Editors", "", "Design", "Sales"])
        ).toBe("Legal, Editors and 2 more");
    });
});

describe("NotificationMessages.details (B2 design 10)", () => {
    it("names the content type, the content, the step's position and the requester", () => {
        const review = createNotificationReview();

        expect(NotificationMessages.details(review, "editorial")).toEqual({
            contentType: "Article",
            contentTitle: "Article 1",
            stepNumber: 2,
            stepCount: 2,
            stepTitle: "Editorial review",
            requester: "Rita Requester"
        });
        expect(NotificationMessages.details(review, "legal")).toMatchObject({
            stepNumber: 1,
            stepCount: 2,
            stepTitle: "Legal review"
        });
    });

    it.each([null, "", "   "])(
        "has no content type for a review requested before it was kept (%j)",
        contentTypeName => {
            const review = createNotificationReview();
            review.targetContext.contentTypeName = contentTypeName;

            expect(NotificationMessages.details(review, "legal")?.contentType).toBeNull();
        }
    );

    it("names a requester with a blank display name `A user`", () => {
        const review = createNotificationReview();
        review.createdBy = { ...requester, displayName: " " };

        expect(NotificationMessages.details(review, "legal")?.requester).toBe("A user");
    });

    it.each([null, "gone"])("has no details for a step that is not in the review (%j)", stepId => {
        expect(NotificationMessages.details(createNotificationReview(), stepId)).toBeUndefined();
    });
});

describe("NotificationMessages.rejected comment clamp (R189a)", () => {
    it("leaves a short comment alone", () => {
        expect(clampedCommentOf("The hero image is missing alt text.")).toBe(
            "The hero image is missing alt text."
        );
    });

    it("trims the comment", () => {
        expect(clampedCommentOf("  Fix the title.\n")).toBe("Fix the title.");
    });

    it("leaves a comment of exactly the maximum length alone", () => {
        const comment = "a".repeat(NOTIFICATION_COMMENT_MAX_LENGTH);

        expect(clampedCommentOf(comment)).toBe(comment);
    });

    it("cuts a longer comment so the result, with the ellipsis, is the maximum length", () => {
        const comment = "a".repeat(NOTIFICATION_COMMENT_MAX_LENGTH + 1);

        const clamped = clampedCommentOf(comment);

        expect(clamped).toBe(`${"a".repeat(NOTIFICATION_COMMENT_MAX_LENGTH - 1)}…`);
        expect(Array.from(clamped)).toHaveLength(NOTIFICATION_COMMENT_MAX_LENGTH);
    });

    it("drops the whitespace left at the cut before the ellipsis", () => {
        const comment = `${"a".repeat(NOTIFICATION_COMMENT_MAX_LENGTH - 3)}   ${"b".repeat(50)}`;

        expect(clampedCommentOf(comment)).toBe(
            `${"a".repeat(NOTIFICATION_COMMENT_MAX_LENGTH - 3)}…`
        );
    });

    it("counts code points and never splits an emoji", () => {
        const comment = `${"a".repeat(NOTIFICATION_COMMENT_MAX_LENGTH - 2)}😀😀😀`;

        const clamped = clampedCommentOf(comment);

        expect(clamped).toBe(`${"a".repeat(NOTIFICATION_COMMENT_MAX_LENGTH - 2)}😀…`);
        expect(Array.from(clamped)).toHaveLength(NOTIFICATION_COMMENT_MAX_LENGTH);
    });

    it("leaves newlines and markup in the comment alone (escaping is the transport's job)", () => {
        expect(clampedCommentOf('Line one\n<b>"two"</b>')).toBe('Line one\n<b>"two"</b>');
    });
});
