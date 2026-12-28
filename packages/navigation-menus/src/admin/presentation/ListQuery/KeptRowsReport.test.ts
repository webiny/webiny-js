import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { observable } from "mobx";
import { runInAction } from "mobx";
import type { KeptFormState } from "~/admin/config/KeptFormState.js";
import type { PendingRow } from "~/admin/domain/listQuery/PendingRow.js";
import { createQueryFields } from "~/admin/testing/createQueryFields.js";
import type { ListFormInput } from "./ListFormInput.js";
import { KeptRowsReport } from "./KeptRowsReport.js";
import { ListQueryState } from "./ListQueryState.js";

interface ISettled {
    value: boolean;
}

interface IHarness {
    query: ListQueryState;
    report: KeptRowsReport;
    settled: ISettled;
    onKeep: Mock<(state: KeptFormState | null) => void>;
    input: (overrides?: Partial<ListFormInput>) => ListFormInput;
}

const KEPT: PendingRow[] = [
    {
        index: 0,
        row: {
            key: "kept-row",
            fieldId: "price",
            operator: "eq",
            value: null,
            filled: false,
            unavailable: null,
            untouched: false
        }
    }
];

const createHarness = (settledAtStart = true): IHarness => {
    const query = new ListQueryState({ extractFolder: false, matchFixed: null });
    query.sync({ title: "A" });
    const settled = observable({ value: settledAtStart });
    const report = new KeptRowsReport(query, () => settled.value);
    const onKeep = vi.fn<(state: KeptFormState | null) => void>();
    const input = (overrides: Partial<ListFormInput> = {}): ListFormInput => ({
        data: {},
        errors: {},
        onChange: vi.fn(),
        onKeep,
        kept: null,
        showUnfinished: false,
        saveAttempt: 0,
        ...overrides
    });
    return { query, report, settled, onKeep, input };
};

const settle = (harness: IHarness, value: boolean): void => {
    runInAction(() => {
        harness.settled.value = value;
    });
};

describe("KeptRowsReport", () => {
    it("tells kept rows from anything else", () => {
        expect(KeptRowsReport.isPendingRows(KEPT)).toBe(true);
        expect(KeptRowsReport.isPendingRows([])).toBe(true);
        expect(KeptRowsReport.isPendingRows(null)).toBe(false);
        expect(KeptRowsReport.isPendingRows("rows")).toBe(false);
        expect(KeptRowsReport.isPendingRows([{ index: 0 }])).toBe(false);
        expect(KeptRowsReport.isPendingRows([{ index: "0", row: KEPT[0].row }])).toBe(false);
    });

    it("puts the kept rows back on start", () => {
        const harness = createHarness();

        harness.report.start(harness.input({ kept: KEPT }));

        expect(harness.query.rows.map(row => row.key)).toEqual(["kept-row", expect.any(String)]);
    });

    it("reports nothing before the loads settle, then what it keeps", () => {
        const harness = createHarness(false);
        harness.report.start(harness.input({ kept: KEPT }));
        expect(harness.onKeep).not.toHaveBeenCalled();

        harness.query.setFields(createQueryFields());
        expect(harness.onKeep).not.toHaveBeenCalled();
        settle(harness, true);

        expect(harness.onKeep).toHaveBeenCalledTimes(1);
        expect(harness.onKeep).toHaveBeenLastCalledWith({
            unfinished: ["where"],
            state: [{ index: 0, row: expect.objectContaining({ key: "kept-row" }) }]
        });
    });

    it("reports kept rows without unfinished keys while their fields are unknown", () => {
        const harness = createHarness();

        harness.report.start(harness.input({ kept: KEPT }));

        expect(harness.onKeep).toHaveBeenLastCalledWith({
            unfinished: [],
            state: [{ index: 0, row: expect.objectContaining({ key: "kept-row" }) }]
        });
    });

    it("reports null when nothing is kept", () => {
        const harness = createHarness();

        harness.report.start(harness.input());

        expect(harness.onKeep).toHaveBeenCalledTimes(1);
        expect(harness.onKeep).toHaveBeenLastCalledWith(null);
    });

    it("keeps reporting once it reported, settled or not", () => {
        const harness = createHarness();
        harness.query.setFields(createQueryFields());
        harness.report.start(harness.input({ kept: KEPT }));
        settle(harness, false);

        harness.query.removeRow("kept-row");

        expect(harness.onKeep).toHaveBeenLastCalledWith(null);
    });

    it("reports a change only when what it keeps changes", () => {
        const harness = createHarness();
        harness.query.setFields(createQueryFields());
        harness.report.start(harness.input({ kept: KEPT }));
        const calls = harness.onKeep.mock.calls.length;

        harness.query.setMatch("any");
        harness.query.setValue(harness.query.rows[1].key, "B");

        expect(harness.onKeep).toHaveBeenCalledTimes(calls);
    });

    it("reveals the empty value errors on a new save attempt only", () => {
        const harness = createHarness();
        harness.query.setFields(createQueryFields());
        harness.report.start(harness.input({ kept: KEPT }));

        harness.report.follow(harness.input());
        expect(harness.query.errorsFor({}).rows).toEqual({});

        harness.report.follow(harness.input({ saveAttempt: 1 }));
        expect(harness.query.errorsFor({}).rows).toEqual({ "kept-row": "Enter a value." });
    });

    it("reveals the kept rows' errors on start for a refused save", () => {
        const harness = createHarness();
        harness.query.setFields(createQueryFields());

        harness.report.start(harness.input({ kept: KEPT, showUnfinished: true }));

        expect(harness.query.errorsFor({}).rows).toEqual({ "kept-row": "Enter a value." });
    });

    it("reports to the latest onKeep and nothing after stop", () => {
        const harness = createHarness();
        harness.query.setFields(createQueryFields());
        harness.report.start(harness.input({ kept: KEPT }));
        const latest = vi.fn<(state: KeptFormState | null) => void>();
        harness.report.follow(harness.input({ onKeep: latest }));

        harness.query.setValue("kept-row", "5");
        expect(latest).toHaveBeenLastCalledWith(null);

        harness.report.stop();
        harness.query.addRow();
        harness.query.setField(harness.query.rows[2].key, "price");
        expect(latest).toHaveBeenCalledTimes(1);
    });
});
