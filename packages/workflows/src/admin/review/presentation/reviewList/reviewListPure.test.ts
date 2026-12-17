// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewListRows } from "~/admin/review/domain/ReviewListRows.js";
import { createActor } from "~/admin/review/testing/createActor.js";
import { createReviewListItem } from "~/admin/review/testing/createReviewListItem.js";
import type { ReviewListItemOverrides } from "~/admin/review/testing/createReviewListItem.js";
import type { IReviewRowBinding } from "./abstractions.js";
import { ReviewTime } from "~/admin/review/presentation/time/ReviewTime.js";
import { ReviewListRowView } from "~/admin/review/presentation/reviewList/ReviewListRowView.js";
import { ReviewListRoute } from "~/admin/review/presentation/reviewList/ReviewListRoute.js";
import { ReviewListStateOptions } from "~/admin/review/presentation/reviewList/ReviewListStateOptions.js";
import type { ReviewListEmptyParams } from "./ReviewListStateOptions.js";
import { REVIEW_LIST_SCOPES } from "./reviewListScopes.js";
import { REVIEW_LIST_STATES } from "./reviewListStates.js";
import { ReviewListSorting } from "~/admin/review/presentation/reviewList/ReviewListSorting.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";

const row = (overrides: ReviewListItemOverrides = {}) => {
    return ReviewListRows.fromReview(createReviewListItem(overrides));
};

describe("review list pure functions", () => {
    it("flips the active sort and starts another field ascending", () => {
        expect(ReviewListSorting.from("lastChangedOn_ASC").toggle("lastChangedOn").toValue()).toBe(
            "lastChangedOn_DESC"
        );
        expect(ReviewListSorting.from("lastChangedOn_DESC").toggle("lastChangedOn").toValue()).toBe(
            "lastChangedOn_ASC"
        );
        expect(ReviewListSorting.from("lastChangedOn_DESC").toggle("title").toValue()).toBe(
            "title_ASC"
        );
        expect(ReviewListSorting.from("title_ASC").toggle("title").toValue()).toBe("title_DESC");
        expect(ReviewListSorting.from("title_DESC").toggle("title").toValue()).toBe("title_ASC");
        expect(ReviewListSorting.from("title_DESC").toggle("lastChangedOn").toValue()).toBe(
            "lastChangedOn_ASC"
        );
    });

    it("gives the table exactly one sorted column for the list's sort", () => {
        expect(ReviewListSorting.from("title_ASC").toTable()).toEqual([
            { id: "title", desc: false }
        ]);
        expect(ReviewListSorting.from("title_DESC").toTable()).toEqual([
            { id: "title", desc: true }
        ]);
        expect(ReviewListSorting.from("lastChangedOn_ASC").toTable()).toEqual([
            { id: "lastChange", desc: false }
        ]);
        expect(ReviewListSorting.from("lastChangedOn_DESC").toTable()).toEqual([
            { id: "lastChange", desc: true }
        ]);
    });

    it("reads the clicked sort field from the table's next sorting", () => {
        const byTitle = [{ id: "title", desc: false }];
        const byChange = [{ id: "lastChange", desc: true }];
        expect(ReviewListSorting.clickedField(byTitle, [{ id: "title", desc: true }])).toBe(
            "title"
        );
        expect(ReviewListSorting.clickedField(byTitle, byChange)).toBe("lastChangedOn");
        expect(ReviewListSorting.clickedField(byTitle, [...byTitle, ...byChange])).toBe(
            "lastChangedOn"
        );
        expect(
            ReviewListSorting.clickedField(byTitle, [{ id: "requesterName", desc: false }])
        ).toBe(null);
    });

    it("knows the scope and state pairs that are empty by definition (B2 design 1)", () => {
        const empty = [
            "pool×failed",
            "pool×approved",
            "pool×rejected",
            "pool×overridden",
            "assignedToMe×failed",
            "teamInReview×failed"
        ];
        for (const scope of REVIEW_LIST_SCOPES.map(item => item.value)) {
            expect(
                ReviewListStateOptions.states(scope)
                    .filter(item => item.disabled)
                    .map(item => `${scope}×${item.value}`)
            ).toEqual(empty.filter(pair => pair.startsWith(`${scope}×`)));
            for (const state of ReviewListStateOptions.states(scope)) {
                expect(state.disabledReason !== null).toBe(state.disabled);
            }
        }
    });

    it("explains every disabled scope and state pair", () => {
        expect(ReviewListStateOptions.disabledReason("pool", "approved")).toBe(
            "Team pool only holds open reviews."
        );
        expect(ReviewListStateOptions.disabledReason("pool", "rejected")).toBe(
            "Team pool only holds open reviews."
        );
        expect(ReviewListStateOptions.disabledReason("pool", "failed")).toBe(
            "Team pool only holds steps waiting for a person, never failed ones."
        );
        expect(ReviewListStateOptions.disabledReason("assignedToMe", "failed")).toBe(
            "Failed steps are AI or automation steps, which no person owns."
        );
        expect(ReviewListStateOptions.disabledReason("teamInReview", "failed")).toBe(
            "Failed steps are AI or automation steps, which no person owns."
        );
        expect(ReviewListStateOptions.disabledReason("pool", "inReview")).toBeNull();
        expect(ReviewListStateOptions.disabledReason("myRequests", "failed")).toBeNull();
    });

    it("defaults the queues to In review and Requested by me and All to All", () => {
        expect(ReviewListRoute.defaultState("assignedToMe")).toBe("inReview");
        expect(ReviewListRoute.defaultState("pool")).toBe("inReview");
        expect(ReviewListRoute.defaultState("teamInReview")).toBe("inReview");
        expect(ReviewListRoute.defaultState("myRequests")).toBe("all");
        expect(ReviewListRoute.defaultState("all")).toBe("all");
    });

    it("labels every review state", () => {
        expect(ReviewListRowView.stateLabel(ReviewState.InProgress)).toBe("In progress");
        expect(ReviewListRowView.stateLabel(ReviewState.Approved)).toBe("Approved");
        expect(ReviewListRowView.stateLabel(ReviewState.Rejected)).toBe("Rejected");
        expect(ReviewListRowView.stateLabel(ReviewState.Cancelled)).toBe("Cancelled");
    });

    it("shows the person for a user owner and the step title for AI and automation", () => {
        const user = createActor({ id: "u1", displayName: "Marko Babić" });
        const ai = createActor({ id: "ai-1", displayName: "gpt-model", type: "ai" });
        const automation = createActor({
            id: "auto-1",
            displayName: "Send webhook",
            type: "automation"
        });

        expect(
            ReviewListRowView.of({
                ...row(),
                owner: user,
                stepTitle: "Editorial check",
                stepState: StepState.InReview
            }).ownerLabel()
        ).toBe("Marko Babić");
        expect(
            ReviewListRowView.of({
                ...row(),
                owner: ai,
                stepTitle: "AI review",
                stepState: StepState.InReview
            }).ownerLabel()
        ).toBe("AI review");
        expect(
            ReviewListRowView.of({
                ...row(),
                owner: automation,
                stepTitle: "Notify web team",
                stepState: StepState.InReview
            }).ownerLabel()
        ).toBe("Notify web team");
        expect(
            ReviewListRowView.of({
                ...row(),
                owner: automation,
                stepTitle: null,
                stepState: StepState.InReview
            }).ownerLabel()
        ).toBe("Send webhook");
    });

    it("shows Team pool for an awaiting step without an owner, nothing otherwise (README 8)", () => {
        expect(
            ReviewListRowView.of({
                ...row(),
                owner: null,
                stepTitle: "Legal sign-off",
                stepState: StepState.Awaiting
            }).ownerLabel()
        ).toBe("Team pool");
        expect(
            ReviewListRowView.of({
                ...row(),
                owner: null,
                stepTitle: "Legal sign-off",
                stepState: StepState.Pending
            }).ownerLabel()
        ).toBeNull();
        expect(
            ReviewListRowView.of({
                ...row(),
                owner: null,
                stepTitle: null,
                stepState: null
            }).ownerLabel()
        ).toBeNull();
    });

    it("formats the last change (README 8)", () => {
        const now = new Date(2026, 9, 16, 12, 0, 0);

        expect(
            ReviewTime.parse(new Date(2026, 9, 16, 11, 59, 40).toISOString()).lastChange(now)
        ).toBe("Just now");
        expect(ReviewTime.parse(new Date(2026, 9, 16, 11, 48).toISOString()).lastChange(now)).toBe(
            "12 min ago"
        );
        expect(ReviewTime.parse(new Date(2026, 9, 16, 9, 0).toISOString()).lastChange(now)).toBe(
            "3 h ago"
        );
        expect(ReviewTime.parse(new Date(2026, 9, 15, 9, 0).toISOString()).lastChange(now)).toBe(
            "Yesterday"
        );
        expect(ReviewTime.parse(new Date(2026, 9, 13, 9, 0).toISOString()).lastChange(now)).toBe(
            "3 days ago"
        );
        expect(ReviewTime.parse(new Date(2026, 9, 17, 9, 0).toISOString()).lastChange(now)).toBe(
            "Just now"
        );
        expect(ReviewTime.parse("not a date").lastChange(now)).toBe("");
    });

    it("builds the list actions from the flags only, through TargetReviewActions.of", () => {
        expect(ReviewListRowView.of(row()).actions()).toEqual([]);

        const actions = ReviewListRowView.of(
            row({
                stepId: "step-9",
                flags: {
                    canStart: true,
                    canTakeOver: true,
                    canReassign: true,
                    canCancel: true,
                    canApprove: true,
                    canReject: true
                }
            })
        ).actions();

        expect(actions.map(action => action.kind).sort()).toEqual([
            "cancel",
            "reassign",
            "start",
            "takeOver"
        ]);
        expect(actions.every(action => action.stepId === "step-9")).toBe(true);
        expect(actions.find(action => action.kind === "start")?.label).toBe("Start");
        expect(actions.find(action => action.kind === "cancel")?.label).toBe("Cancel review");
    });

    it("offers Restart on a failed step only with canRestart", () => {
        expect(
            ReviewListRowView.of(row({ stepState: StepState.Failed, flags: { canCancel: true } }))
                .actions()
                .map(action => action.kind)
        ).toEqual(["cancel"]);

        const actions = ReviewListRowView.of(
            row({
                stepId: "step-4",
                stepState: StepState.Failed,
                flags: { canRestart: true, canCancel: true }
            })
        ).actions();

        expect(actions.map(action => action.kind)).toEqual(["cancel", "restart"]);
        expect(actions.find(action => action.kind === "restart")).toEqual({
            kind: "restart",
            label: "Restart",
            icon: "refresh",
            stepId: "step-4",
            emphasis: "secondary",
            disabledReason: null
        });
    });

    it("has an empty state per scope, for filters and for a viewer in no team", () => {
        const empty = (overrides: Partial<ReviewListEmptyParams>) => {
            return ReviewListStateOptions.emptyState({
                scope: "assignedToMe",
                state: "inReview",
                hasFilters: false,
                hasTeams: true,
                showContentType: true,
                appLabel: "CMS",
                ...overrides
            });
        };
        const filtered = {
            title: "No reviews match these filters",
            description: "Try another title, content model or state, or clear the filters."
        };

        expect(empty({})).toEqual({
            title: "Nothing assigned to you",
            description: "Steps you own and are reviewing appear here."
        });
        expect(empty({ state: "all" }).title).toBe("Nothing assigned to you");
        expect(empty({ scope: "pool" })).toEqual({
            title: "Your team pools are empty",
            description: "Steps waiting for someone in your teams to start them appear here."
        });
        expect(empty({ scope: "teamInReview" })).toEqual({
            title: "Nobody in your teams is reviewing",
            description: "Steps that a teammate is reviewing appear here."
        });
        expect(empty({ scope: "myRequests", state: "all" })).toEqual({
            title: "You haven’t requested any reviews",
            description: "Request a review from the review bar in the content editor."
        });
        expect(empty({ scope: "myRequests" }).title).toBe("You haven’t requested any reviews");
        expect(empty({ scope: "all", state: "all" })).toEqual({
            title: "No reviews yet",
            description: "Reviews you can act on or follow appear here."
        });
        expect(empty({ scope: "pool", hasFilters: true })).toEqual(filtered);
        expect(empty({ scope: "myRequests", state: "approved" })).toEqual(filtered);
        expect(empty({ scope: "assignedToMe", state: "rejected" })).toEqual(filtered);

        const noTeam = {
            title: "You’re not in a reviewing team",
            description: "Ask a workflow manager to add you to a team that reviews CMS content."
        };
        expect(empty({ scope: "pool", hasTeams: false })).toEqual(noTeam);
        expect(empty({ scope: "teamInReview", hasTeams: false })).toEqual(noTeam);
        expect(
            empty({ scope: "pool", hasTeams: false, appLabel: "Website Builder" }).description
        ).toBe("Ask a workflow manager to add you to a team that reviews Website Builder content.");
        expect(empty({ hasTeams: false }).title).toBe("Nothing assigned to you");
        expect(empty({ scope: "pool", hasTeams: false, hasFilters: true })).toEqual(filtered);
    });

    it("names no content model in the filtered empty state of an app without one", () => {
        expect(
            ReviewListStateOptions.emptyState({
                scope: "pool",
                state: "inReview",
                hasFilters: true,
                hasTeams: true,
                showContentType: false,
                appLabel: "Website Builder"
            })
        ).toEqual({
            title: "No reviews match these filters",
            description: "Try another title or state, or clear the filters."
        });
    });

    it("keeps the failed steps empty state for state Failed", () => {
        const failed = {
            title: "No failed steps",
            description: "AI and automation steps that hit a technical error appear here."
        };
        for (const scope of ["all", "myRequests"] as ReviewListScope[]) {
            expect(
                ReviewListStateOptions.emptyState({
                    scope,
                    state: "failed",
                    hasFilters: false,
                    hasTeams: false,
                    showContentType: true,
                    appLabel: "CMS"
                })
            ).toEqual(failed);
        }
    });

    it("lists the scopes and states in design order and parses their values", () => {
        expect(REVIEW_LIST_SCOPES.map(scope => scope.label)).toEqual([
            "Assigned to me",
            "Team pool",
            "Team in review",
            "Requested by me",
            "All"
        ]);
        expect(REVIEW_LIST_STATES.map(state => state.label)).toEqual([
            "All",
            "In review",
            "Failed",
            "Approved",
            "Rejected",
            "Force published"
        ]);
        expect(ReviewListRoute.parseScope("pool")).toBe("pool");
        expect(ReviewListRoute.parseScope("all")).toBe("all");
        expect(ReviewListRoute.parseScope("failedSteps")).toBeNull();
        expect(ReviewListRoute.parseScope(undefined)).toBeNull();
        expect(ReviewListRoute.parseState("failed")).toBe("failed");
        expect(ReviewListRoute.parseState("awaiting")).toBeNull();
        expect(ReviewListRoute.parseState(null)).toBeNull();
    });

    it("lists every scope, All last, as every scope is open to every viewer", () => {
        expect(REVIEW_LIST_SCOPES.map(scope => scope.value)).toEqual([
            "assignedToMe",
            "pool",
            "teamInReview",
            "myRequests",
            "all"
        ]);
    });

    it("detects a changed row by step, state, owner, review state and last change", () => {
        const base = row({ id: "r1" });

        expect(ReviewListRowView.of(row({ id: "r1" })).hasChangedFrom(base)).toBe(false);
        expect(ReviewListRowView.of(row({ id: "r1", stepId: "step-2" })).hasChangedFrom(base)).toBe(
            true
        );
        expect(
            ReviewListRowView.of(row({ id: "r1", stepState: StepState.InReview })).hasChangedFrom(
                base
            )
        ).toBe(true);
        expect(
            ReviewListRowView.of(
                row({ id: "r1", owner: createActor({ id: "u9", displayName: "X" }) })
            ).hasChangedFrom(base)
        ).toBe(true);
        expect(
            ReviewListRowView.of(row({ id: "r1", state: ReviewState.Approved })).hasChangedFrom(
                base
            )
        ).toBe(true);
        expect(
            ReviewListRowView.of(
                row({ id: "r1", lastChangedOn: "2026-10-17T10:00:00.000Z" })
            ).hasChangedFrom(base)
        ).toBe(true);
    });

    it("knows which row sorts after the last row of a refetch window", () => {
        const early = row({ id: "early", lastChangedOn: "2026-10-16T08:00:00.000Z" });
        const late = row({ id: "late", lastChangedOn: "2026-10-16T09:00:00.000Z" });

        expect(ReviewListRowView.of(late).isBeyondRefetchWindow(early, "lastChangedOn_ASC")).toBe(
            true
        );
        expect(ReviewListRowView.of(early).isBeyondRefetchWindow(late, "lastChangedOn_ASC")).toBe(
            false
        );
        expect(ReviewListRowView.of(early).isBeyondRefetchWindow(late, "lastChangedOn_DESC")).toBe(
            true
        );
        expect(ReviewListRowView.of(late).isBeyondRefetchWindow(early, "lastChangedOn_DESC")).toBe(
            false
        );
        expect(ReviewListRowView.of(late).isBeyondRefetchWindow(null, "lastChangedOn_ASC")).toBe(
            true
        );

        const alpha = row({ id: "alpha", title: "  alpha" });
        const beta = row({ id: "beta", title: "Beta" });
        expect(ReviewListRowView.of(beta).isBeyondRefetchWindow(alpha, "title_ASC")).toBe(true);
        expect(ReviewListRowView.of(alpha).isBeyondRefetchWindow(beta, "title_ASC")).toBe(false);
        expect(ReviewListRowView.of(alpha).isBeyondRefetchWindow(beta, "title_DESC")).toBe(true);
        expect(ReviewListRowView.of(beta).isBeyondRefetchWindow(alpha, "title_DESC")).toBe(false);
        expect(
            ReviewListRowView.of(alpha).isBeyondRefetchWindow(
                row({ id: "a2", title: "ALPHA" }),
                "title_ASC"
            )
        ).toBe(true);
    });

    it("resolves a row's binding, URL and content type label, or nothing for an unbound namespace", () => {
        const binding: IReviewRowBinding = {
            getContentUrl: ref => `/c/${ref.contentTypeId}?id=${ref.targetRevisionId}`,
            getContentTypeLabel: contentTypeId => `Type ${contentTypeId}`,
            renderContentTypeIcon: () => null
        };
        const provider = {
            getBinding: (namespace: string) => (namespace === "cms.article" ? binding : null)
        };

        const bound = ReviewListRowView.of(
            row({ targetRevisionId: "e1#1", modelId: "article" })
        ).binding(provider);
        expect(bound.binding).toBe(binding);
        expect(bound.contentUrl).toBe("/c/article?id=e1#1");
        expect(bound.contentTypeLabel).toBe("Type article");

        const unbound = ReviewListRowView.of(row({ namespace: "other.app" })).binding(provider);
        expect(unbound).toEqual({
            binding: null,
            contentUrl: null,
            contentTypeLabel: null,
            contentTypeIcon: null
        });

        expect(ReviewListRowView.of(row()).binding(null)).toEqual({
            binding: null,
            contentUrl: null,
            contentTypeLabel: null,
            contentTypeIcon: null
        });
    });

    it("counts a search, a content model, Approved and Rejected as filters, not a scope's own state", () => {
        expect(ReviewListRoute.isFiltered(false, "inReview")).toBe(false);
        expect(ReviewListRoute.isFiltered(false, "all")).toBe(false);
        expect(ReviewListRoute.isFiltered(false, "failed")).toBe(false);
        expect(ReviewListRoute.isFiltered(false, "approved")).toBe(true);
        expect(ReviewListRoute.isFiltered(false, "rejected")).toBe(true);
        expect(ReviewListRoute.isFiltered(true, "inReview")).toBe(true);
    });

    it("resolves the route's scope and state with the defaults and the empty-by-definition fallback", () => {
        expect(ReviewListRoute.resolve({ scope: null, state: null })).toEqual({
            scope: "assignedToMe",
            state: "inReview"
        });
        expect(ReviewListRoute.resolve({ scope: "myRequests", state: null })).toEqual({
            scope: "myRequests",
            state: "all"
        });
        expect(ReviewListRoute.resolve({ scope: "pool", state: "approved" })).toEqual({
            scope: "pool",
            state: "inReview"
        });
        expect(ReviewListRoute.resolve({ scope: "all", state: "failed" })).toEqual({
            scope: "all",
            state: "failed"
        });
    });
});
