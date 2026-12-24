import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import type { NavigationMenuValidationIssue } from "~/admin/domain/errors.js";
import { PendingRevisionIssues } from "./abstractions.js";
import { PendingRevisionIssuesFeature } from "./feature.js";

const ISSUES: NavigationMenuValidationIssue[] = [
    { path: "nodes.b.title", nodeId: "b", code: "required", message: "Required." }
];

const createStore = (): PendingRevisionIssues.Interface => {
    const container = new Container();
    PendingRevisionIssuesFeature.register(container);
    return container.resolve(PendingRevisionIssues);
};

describe("PendingRevisionIssues", () => {
    it("hands the issues to the revision they were kept for, once", () => {
        const store = createStore();
        store.put("main#0005", ISSUES);

        expect(store.take("main#0005")).toEqual(ISSUES);
        expect(store.take("main#0005")).toBeNull();
    });

    it("hands nothing to another revision and drops the entry", () => {
        const store = createStore();
        store.put("main#0005", ISSUES);

        expect(store.take("main#0006")).toBeNull();
        expect(store.take("main#0005")).toBeNull();
    });

    it("keeps only the last entry", () => {
        const store = createStore();
        store.put("main#0005", ISSUES);
        store.put("main#0006", []);

        expect(store.take("main#0005")).toBeNull();
    });

    it("drops the entry on clear", () => {
        const store = createStore();
        store.put("main#0005", ISSUES);

        store.clear();

        expect(store.take("main#0005")).toBeNull();
    });

    it("resolves to one instance from two sibling child containers", () => {
        const container = new Container();
        PendingRevisionIssuesFeature.register(container);
        const first = container.createChildContainer();
        const second = container.createChildContainer();

        const fromFirst = first.resolve(PendingRevisionIssues);
        const fromSecond = second.resolve(PendingRevisionIssues);
        fromFirst.put("main#0005", ISSUES);

        expect(fromSecond).toBe(fromFirst);
        expect(fromSecond.take("main#0005")).toEqual(ISSUES);
    });
});
