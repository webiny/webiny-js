import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { GeneratedRowsVm } from "./abstractions.js";
import { ListPreviewStates } from "./ListPreviewStates.js";

const vm = (overrides: Partial<GeneratedRowsVm> = {}): GeneratedRowsVm => ({
    rows: {},
    queryErrors: {},
    readAt: {},
    loadingIds: [],
    failedIds: [],
    lastCounts: {},
    ...overrides
});

const formatTime = (iso: string): string => `at ${iso}`;

describe("ListPreviewStates", () => {
    it("has no state for a list node never read", () => {
        expect(ListPreviewStates.of(vm(), formatTime)).toEqual({});
    });

    it("marks a read node loaded with its formatted read time", () => {
        const states = ListPreviewStates.of(
            vm({
                rows: { news: { rows: [], showAllCount: null } },
                readAt: { news: "T1" }
            }),
            formatTime
        );
        expect(states).toEqual({ news: { status: "loaded", readLabel: "at T1" } });
    });

    it("marks a read answered with a query error loaded", () => {
        const states = ListPreviewStates.of(
            vm({
                rows: { news: { rows: [], showAllCount: null } },
                queryErrors: { news: { code: "fieldRemoved", field: "Region", message: "Gone." } },
                readAt: { news: "T1" }
            }),
            formatTime
        );
        expect(states.news).toEqual({ status: "loaded", readLabel: "at T1" });
    });

    it("marks a failed read failed", () => {
        expect(ListPreviewStates.of(vm({ failedIds: ["news"] }), formatTime)).toEqual({
            news: { status: "failed", readLabel: null }
        });
    });

    it("lets loading win over failed and failed over loaded", () => {
        const states = ListPreviewStates.of(
            vm({
                readAt: { both: "T1", old: "T2" },
                loadingIds: ["both", "fresh"],
                failedIds: ["both", "old"]
            }),
            formatTime
        );
        expect(states).toEqual({
            both: { status: "loading", readLabel: "at T1" },
            fresh: { status: "loading", readLabel: null },
            old: { status: "failed", readLabel: "at T2" }
        });
    });
});
