import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import { createQueryFields } from "~/admin/testing/createQueryFields.js";
import type { ListQueryStateOptions } from "./ListQueryState.js";
import { ListQueryState } from "./ListQueryState.js";

const CMS: ListQueryStateOptions = { extractFolder: false, matchFixed: null };
const PAGES: ListQueryStateOptions = { extractFolder: true, matchFixed: "all" };

const createState = (
    options: ListQueryStateOptions = CMS,
    fields?: QueryField[]
): ListQueryState => {
    const state = new ListQueryState(options);
    state.setFields(fields ?? createQueryFields());
    return state;
};

const lastKey = (state: ListQueryState): string => state.rows[state.rows.length - 1].key;

describe("ListQueryState", () => {
    it("reads rows from where and writes them back", () => {
        const state = createState();
        state.sync({ AND: [{ title: "A" }, { price_gte: 10 }] });

        expect(state.rows.map(row => [row.fieldId, row.operator, row.value])).toEqual([
            ["title", "eq", "A"],
            ["price", "gte", 10]
        ]);
        expect(state.written().where).toEqual({ AND: [{ title: "A" }, { price_gte: 10 }] });
    });

    it("starts a new row with the first field and operator, unfilled and out of where", () => {
        const state = createState();
        state.addRow();

        expect(state.rows).toEqual([
            {
                key: expect.any(String),
                fieldId: "title",
                operator: "eq",
                value: null,
                filled: false,
                unavailable: null,
                untouched: true
            }
        ]);
        expect(state.written().where).toBeUndefined();
    });

    it("keeps an unfilled row through an edit of another row and a sync with the last written where", () => {
        const state = createState();
        state.sync({ title: "A" });
        const filledKey = state.rows[0].key;
        state.addRow();
        state.setValue(filledKey, "B");
        const where = state.written().where;

        state.sync({ ...where });

        expect(where).toEqual({ title: "B" });
        expect(state.rows).toHaveLength(2);
        expect(state.rows[1].filled).toBe(false);
    });

    it("replaces the rows when a different where arrives", () => {
        const state = createState();
        state.sync({ title: "A" });
        state.addRow();

        state.sync({ price_gte: 3 });

        expect(state.rows.map(row => row.fieldId)).toEqual(["price"]);
    });

    it("drops everything on reset", () => {
        const state = createState();
        state.sync({ OR: [{ title: "A" }] });
        state.addRow();

        state.reset();

        expect(state.rows).toEqual([]);
        expect(state.match).toBe("all");
        expect(state.written().where).toBeUndefined();
    });

    it("opens a non-representable where in Raw untouched and refuses Conditions", () => {
        const state = createState();
        const where = { AND: [{ OR: [{ title: "A" }, { title: "B" }] }] };
        state.sync(where);

        expect(state.representable).toBe(false);
        expect(state.mode).toBe("raw");
        expect(state.rawNote).toBe("These conditions can't be shown as a list. Edit them here.");
        expect(JSON.parse(state.rawText)).toEqual(where);
        expect(state.written().where).toEqual(where);

        state.setMode("conditions");
        expect(state.mode).toBe("raw");
    });

    it("does not represent a stored OR when the match is fixed to all", () => {
        const state = createState(PAGES);
        state.sync({ OR: [{ path: "/a" }] });

        expect(state.representable).toBe(false);
        expect(state.mode).toBe("raw");
    });

    it("adds at most 50 rows", () => {
        const state = createState();
        for (let index = 0; index < 55; index++) {
            state.addRow();
        }
        expect(state.rows).toHaveLength(50);
    });

    it("marks nothing before fields arrive, then marks the removed field and keeps an unfilled row", () => {
        const state = new ListQueryState(CMS);
        state.sync({ AND: [{ region: "eu" }, { title: "A" }] });
        expect(state.rows.map(row => row.unavailable)).toEqual([null, null]);

        state.setFields(createQueryFields());
        state.addRow();
        state.setFields(createQueryFields());

        expect(state.rows.map(row => row.unavailable)).toEqual(["field", null, null]);
        expect(state.rows[2].filled).toBe(false);
    });

    it("clearFields forgets the fields: rows read after it are marked only by the next setFields", () => {
        const state = createState();
        state.sync({ region: "eu" });
        expect(state.rows[0].unavailable).toBe("field");

        state.clearFields();
        expect(state.rows[0].unavailable).toBeNull();
        state.sync({ AND: [{ region: "eu" }, { title: "A" }] });
        expect(state.rows.map(row => row.unavailable)).toEqual([null, null]);

        state.setFields(createQueryFields());
        expect(state.rows.map(row => row.unavailable)).toEqual(["field", null]);
    });

    it("keeps a removed-field row as read through a change of another row", () => {
        const state = createState();
        state.sync({ AND: [{ region_in: ["eu"] }, { title: "A" }] });
        state.setValue(state.rows[1].key, "B");

        expect(state.written().where).toEqual({ AND: [{ region_in: ["eu"] }, { title: "B" }] });
    });

    it("writes is empty / is not empty as null and reads them back", () => {
        const state = createState();
        state.addRow();
        state.setOperator(lastKey(state), "empty");
        state.addRow();
        state.setField(lastKey(state), "price");
        state.setOperator(lastKey(state), "not_empty");

        const where = state.written().where;
        expect(where).toEqual({ AND: [{ title: null }, { price_not: null }] });

        const other = createState();
        other.sync(where);
        expect(other.rows.map(row => [row.operator, row.unavailable])).toEqual([
            ["empty", null],
            ["not_empty", null]
        ]);
    });

    it("marks a null row on a field without emptyOperators", () => {
        const state = createState();
        state.sync({ path: null });
        expect(state.rows[0]).toMatchObject({ operator: "empty", unavailable: "operator" });
    });

    it("leaves a cleared text value unfilled and out of where", () => {
        const state = createState();
        state.sync({ title: "A" });
        state.setValue(state.rows[0].key, "");

        expect(state.rows[0].filled).toBe(false);
        expect(state.written().where).toBeUndefined();
    });

    it("changing the field resets operator and value", () => {
        const state = createState();
        state.sync({ title_contains: "A" });
        state.setField(state.rows[0].key, "price");

        expect(state.rows[0]).toMatchObject({
            fieldId: "price",
            operator: "eq",
            value: null,
            filled: false,
            unavailable: null
        });
    });

    it("keeps the value when the new operator takes the same input", () => {
        const state = createState();
        state.sync({ title: "A" });
        state.setOperator(state.rows[0].key, "contains");
        expect(state.written().where).toEqual({ title_contains: "A" });

        state.setOperator(state.rows[0].key, "in");
        expect(state.rows[0]).toMatchObject({ value: null, filled: false });
    });

    it("shows a number list error and leaves the row unfilled", () => {
        const state = createState();
        state.addRow();
        const key = lastKey(state);
        state.setField(key, "price");
        state.setOperator(key, "in");
        state.setValue(key, ["1", "x"]);

        expect(state.rows[0].filled).toBe(false);
        expect(state.errorsFor({}).rows[key]).toBe("Use numbers only.");

        state.setValue(key, ["1", "2"]);
        expect(state.errorsFor({}).rows[key]).toBeUndefined();
        expect(state.written().where).toEqual({ price_in: [1, 2] });
    });

    it("writes any as OR and keeps all when the match is fixed", () => {
        const state = createState();
        state.sync({ title: "A" });
        state.setMatch("any");
        expect(state.written().where).toEqual({ OR: [{ title: "A" }] });

        const pages = createState(PAGES);
        pages.sync({ path: "/a" });
        pages.setMatch("any");
        expect(pages.match).toBe("all");
    });

    it("writes the folder extra alone, with rows, and maps a flat folder error to extra", () => {
        const state = createState(PAGES);
        state.setExtra({ folderId: "f1" });
        expect(state.written().where).toEqual({ folderId: "f1" });
        expect(state.errorsFor({ "where.folderId": "Gone." }).extra).toBe("Gone.");

        state.sync({ AND: [{ path: "/a" }, { folderId: "f2" }] });
        expect(state.extra).toEqual({ folderId: "f2" });
        expect(state.rows.map(row => row.fieldId)).toEqual(["path"]);

        state.setExtra(null);
        expect(state.written().where).toEqual({ path: "/a" });
    });

    it("maps where.AND.<i> to the written row", () => {
        const state = createState();
        state.addRow();
        state.sync({ AND: [{ title: "A" }, { price_gte: 3 }] });
        const errors = state.errorsFor({ "where.AND.1.price_gte": "Too big." });
        expect(errors.rows[state.rows[1].key]).toBe("Too big.");
    });

    it("keeps a stored flat multi-key where untouched until an edit and maps its key errors", () => {
        const state = createState();
        state.sync({ category: "energy", price_gte: 10 });
        const [category, price] = state.rows.map(row => row.key);

        expect(state.written().where).toEqual({ category: "energy", price_gte: 10 });
        state.addRow();
        expect(state.written().where).toEqual({ category: "energy", price_gte: 10 });
        const errors = state.errorsFor({
            "where.price_gte": "Too big.",
            "where.category": "Gone."
        });
        expect(errors.rows).toEqual({ [price]: "Too big.", [category]: "Gone." });

        state.setValue(price, "12");
        expect(state.written().where).toEqual({ AND: [{ category: "energy" }, { price_gte: 12 }] });
        expect(state.errorsFor({ "where.AND.1.price_gte": "Too big." }).rows).toEqual({
            [price]: "Too big."
        });
    });

    it("maps errors of a stored multi-key AND entry to its rows", () => {
        const state = createState();
        state.sync({ AND: [{ title: "A", price_gte: 1 }, { active: true }] });
        const [title, price, active] = state.rows.map(row => row.key);

        const errors = state.errorsFor({
            "where.AND.0.price_gte": "Too big.",
            "where.AND.1": "No.",
            "where.AND.0": "Bad entry."
        });
        expect(errors.rows).toEqual({ [price]: "Too big.", [active]: "No." });
        expect(errors.block).toBe("Bad entry.");
        expect(title).toEqual(expect.any(String));
        expect(state.written().where).toEqual({
            AND: [{ title: "A", price_gte: 1 }, { active: true }]
        });
    });

    it("switches to Raw with the current where as pretty JSON and commits valid JSON on blur", () => {
        const state = createState();
        state.sync({ title: "A" });
        state.setMode("raw");
        expect(state.rawText).toBe(JSON.stringify({ title: "A" }, null, 2));

        state.setRawText('{ "price_gte": 5 }');
        state.commitRaw();
        expect(state.rawError).toBeNull();
        expect(state.written().where).toEqual({ price_gte: 5 });
        expect(state.rows.map(row => row.fieldId)).toEqual(["price"]);

        state.setMode("conditions");
        expect(state.mode).toBe("conditions");
    });

    it("keeps the old where for invalid Raw JSON", () => {
        const state = createState();
        state.sync({ title: "A" });
        state.setMode("raw");
        state.setRawText("{ nope");
        state.commitRaw();

        expect(state.rawError).toBe("This is not valid JSON.");
        expect(state.written().where).toEqual({ title: "A" });
    });

    it("keeps a committed Raw where as written, also when it is not representable", () => {
        const state = createState();
        state.setMode("raw");
        state.setRawText('{ "AND": [{ "OR": [{ "title": "A" }] }] }');
        state.commitRaw();

        expect(state.representable).toBe(false);
        expect(state.written().where).toEqual({ AND: [{ OR: [{ title: "A" }] }] });

        state.setRawText('{ "title": "B" }');
        state.commitRaw();
        expect(state.representable).toBe(true);
        state.setMode("conditions");
        expect(state.mode).toBe("conditions");
    });

    it("clears where for an empty Raw text", () => {
        const state = createState();
        state.sync({ title: "A" });
        state.setMode("raw");
        state.setRawText("");
        state.commitRaw();
        expect(state.written().where).toBeUndefined();
    });

    describe("unfinished rows", () => {
        it("does not count a row that was only added", () => {
            const state = createState();
            state.addRow();

            expect(state.unfinished).toEqual([]);
        });

        it("counts an edited row without a value", () => {
            const state = createState();
            state.addRow();
            const key = lastKey(state);
            state.setOperator(key, "contains");

            expect(state.unfinished).toEqual([key]);
        });

        it("does not count is empty and is not empty", () => {
            const state = createState();
            state.addRow();
            const key = lastKey(state);
            state.setOperator(key, "empty");
            state.addRow();
            const other = lastKey(state);
            state.setOperator(other, "not_empty");

            expect(state.unfinished).toEqual([]);
        });

        it("shows the error only after revealEmpty, which drops the untouched rows", () => {
            const state = createState();
            state.sync({ title: "A" });
            state.addRow();
            const key = lastKey(state);
            state.setField(key, "price");
            state.addRow();

            expect(state.errorsFor({}).rows).toEqual({});
            state.revealEmpty();

            expect(state.rows.map(row => row.key)).toEqual([state.rows[0].key, key]);
            expect(state.errorsFor({}).rows).toEqual({ [key]: "Enter a value." });
            expect(state.written().where).toEqual({ title: "A" });
        });

        it.each([
            ["active", "Choose a value."],
            ["category", "Choose a value."],
            ["publishedOn", "Choose a date."]
        ])("shows the text of the %s value input", (fieldId, text) => {
            const state = createState();
            state.addRow();
            const key = lastKey(state);
            state.setField(key, fieldId);
            state.revealEmpty();

            expect(state.errorsFor({}).rows).toEqual({ [key]: text });
        });

        it("shows the date text for a date-kind operator", () => {
            const state = createState();
            state.addRow();
            const key = lastKey(state);
            state.setField(key, "publishedOn");
            state.setOperator(key, "gt");
            state.revealEmpty();

            expect(state.errorsFor({}).rows).toEqual({ [key]: "Choose a date." });
        });

        it("lets a value the input refused keep its own error", () => {
            const state = createState();
            state.addRow();
            const key = lastKey(state);
            state.setField(key, "price");
            state.setOperator(key, "in");
            state.revealEmpty();
            state.setValue(key, ["abc"]);

            expect(state.unfinished).toEqual([key]);
            expect(state.errorsFor({}).rows).toEqual({ [key]: "Use numbers only." });
        });

        it("clears the error once the value is filled", () => {
            const state = createState();
            state.addRow();
            const key = lastKey(state);
            state.setField(key, "price");
            state.revealEmpty();
            state.setValue(key, "5");

            expect(state.unfinished).toEqual([]);
            expect(state.errorsFor({}).rows).toEqual({});
        });

        it("clears the error when the operator becomes is empty", () => {
            const state = createState();
            state.addRow();
            const key = lastKey(state);
            state.setField(key, "price");
            state.revealEmpty();
            state.setOperator(key, "empty");

            expect(state.errorsFor({}).rows).toEqual({});
        });

        it("clears the error when the row is removed", () => {
            const state = createState();
            state.addRow();
            const key = lastKey(state);
            state.setField(key, "price");
            state.revealEmpty();
            state.removeRow(key);

            expect(state.unfinished).toEqual([]);
            expect(state.errorsFor({}).rows).toEqual({});
        });

        it("does not count rows in Raw, and counts them again after it", () => {
            const state = createState();
            state.sync({ title: "A" });
            state.addRow();
            const key = lastKey(state);
            state.setField(key, "price");

            state.setMode("raw");
            expect(state.unfinished).toEqual([]);

            state.setMode("conditions");
            expect(state.unfinished).toEqual([key]);
        });

        it("keeps the folder extra with match all when dropping untouched rows", () => {
            const state = createState(PAGES);
            state.sync({ AND: [{ folderId: "f1" }, { title: "A" }] });
            state.addRow();
            state.revealEmpty();

            expect(state.match).toBe("all");
            expect(state.extra).toEqual({ folderId: "f1" });
            expect(state.written().where).toEqual({ AND: [{ folderId: "f1" }, { title: "A" }] });
        });
    });

    describe("pending rows", () => {
        it("are the edited rows without a value, with their place, in any mode", () => {
            const state = createState();
            state.sync({ AND: [{ title: "A" }, { price_gte: 10 }] });
            state.addRow();
            const key = lastKey(state);
            state.setField(key, "category");
            state.addRow();

            expect(state.pendingRows).toEqual([
                { index: 2, row: expect.objectContaining({ key, fieldId: "category" }) }
            ]);
            state.setMode("raw");
            expect(state.pendingRows.map(item => item.row.key)).toEqual([key]);
        });

        it("keep a typed value the input refused", () => {
            const state = createState();
            state.addRow();
            const key = lastKey(state);
            state.setField(key, "price");
            state.setOperator(key, "between");
            state.setValue(key, ["3", ""]);

            expect(state.pendingRows[0].row.input).toEqual(["3", ""]);
        });

        it("come back at their place, clamped to the rows there are", () => {
            const first = createState();
            first.sync({ AND: [{ title: "A" }, { price_gte: 10 }] });
            first.addRow();
            const middle = lastKey(first);
            first.setField(middle, "category");
            first.addRow();
            const last = lastKey(first);
            first.setField(last, "price");
            first.setOperator(last, "between");
            first.setValue(last, ["3", ""]);
            const [middleRow, lastRow] = first.pendingRows;
            const pending = [
                { ...middleRow, index: 1 },
                { ...lastRow, index: 9 }
            ];

            const state = createState();
            state.sync({ AND: [{ title: "A" }, { price_gte: 10 }] });
            state.restore(pending, false);

            expect(state.rows.map(row => row.key)).toEqual([
                state.rows[0].key,
                middle,
                state.rows[2].key,
                last
            ]);
            expect(state.rows[2].fieldId).toBe("price");
            expect(state.rows[3].input).toEqual(["3", ""]);
            expect(state.unfinished).toEqual([middle, last]);
            expect(state.written().where).toEqual({ AND: [{ title: "A" }, { price_gte: 10 }] });
            expect(state.errorsFor({}).rows).toEqual({});
        });

        it("skip a row whose key is already shown", () => {
            const state = createState();
            state.addRow();
            const key = lastKey(state);
            state.setField(key, "price");
            const pending = state.pendingRows;

            state.restore(pending, false);

            expect(state.rows.map(row => row.key)).toEqual([key]);
        });

        it("show their errors when revealed, once the fields are known", () => {
            const first = createState();
            first.addRow();
            const key = lastKey(first);
            first.setField(key, "publishedOn");
            const pending = first.pendingRows;

            const state = new ListQueryState(CMS);
            state.sync(undefined);
            state.restore(pending, true);
            expect(state.unfinished).toEqual([]);
            expect(state.errorsFor({}).rows).toEqual({});

            state.setFields(createQueryFields());

            expect(state.unfinished).toEqual([key]);
            expect(state.errorsFor({}).rows).toEqual({ [key]: "Choose a date." });
        });
    });

    describe("raw validation", () => {
        beforeEach(() => {
            vi.useFakeTimers();
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it("shows the parse error 400 ms after the last keystroke, without applying", () => {
            const state = createState();
            state.sync({ title: "A" });
            state.setMode("raw");
            state.setRawText("{ nope");
            vi.advanceTimersByTime(399);
            expect(state.rawError).toBeNull();

            vi.advanceTimersByTime(1);
            expect(state.rawError).toBe("This is not valid JSON.");
            expect(state.written().where).toEqual({ title: "A" });
        });

        it("restarts the delay on each keystroke", () => {
            const state = createState();
            state.setMode("raw");
            state.setRawText("{");
            vi.advanceTimersByTime(300);
            state.setRawText("{ n");
            vi.advanceTimersByTime(300);
            expect(state.rawError).toBeNull();
            vi.advanceTimersByTime(100);
            expect(state.rawError).toBe("This is not valid JSON.");
        });

        it("clears the error and applies the text once typing turns valid", () => {
            const state = createState();
            state.sync({ title: "A" });
            state.setMode("raw");
            state.setRawText("{ nope");
            vi.advanceTimersByTime(400);
            expect(state.rawError).toBe("This is not valid JSON.");
            state.setRawText('{ "price_gte": 5 }');
            vi.advanceTimersByTime(400);
            expect(state.rawError).toBeNull();
            expect(state.written().where).toEqual({ price_gte: 5 });
        });

        it("applies valid text after the pause and calls onRawCommit once", () => {
            const onRawCommit = vi.fn();
            const state = createState({ ...CMS, onRawCommit });
            state.sync({ title: "A" });
            state.setMode("raw");
            state.setRawText('{ "price_gte": 5 }');
            vi.advanceTimersByTime(399);
            expect(onRawCommit).not.toHaveBeenCalled();

            vi.advanceTimersByTime(1);
            expect(state.written().where).toEqual({ price_gte: 5 });
            expect(onRawCommit).toHaveBeenCalledTimes(1);
        });

        it("does not apply invalid text or call onRawCommit", () => {
            const onRawCommit = vi.fn();
            const state = createState({ ...CMS, onRawCommit });
            state.sync({ title: "A" });
            state.setMode("raw");
            state.setRawText("{ nope");
            vi.advanceTimersByTime(400);
            expect(state.written().where).toEqual({ title: "A" });
            expect(onRawCommit).not.toHaveBeenCalled();
        });

        it("keeps the latest text when typing continues after an applied pause", () => {
            const state = createState({
                ...CMS,
                onRawCommit: () => state.sync(state.written().where)
            });
            state.setMode("raw");
            state.setRawText('{ "title": "A" }');
            vi.advanceTimersByTime(400);
            expect(state.rawText).toBe('{ "title": "A" }');

            state.setRawText('{ "title": "AB" }');
            expect(state.rawText).toBe('{ "title": "AB" }');
            vi.advanceTimersByTime(400);
            expect(state.rawText).toBe('{ "title": "AB" }');
            expect(state.written().where).toEqual({ title: "AB" });
        });

        it("clears the filter when the text is emptied and typing pauses", () => {
            const onRawCommit = vi.fn();
            const state = createState({ ...CMS, onRawCommit });
            state.sync({ title: "A" });
            state.setMode("raw");
            state.setRawText("");
            vi.advanceTimersByTime(400);
            expect(state.written().where).toBeUndefined();
            expect(onRawCommit).toHaveBeenCalledTimes(1);
        });

        it("validateRaw sets the error without applying", () => {
            const state = createState();
            state.setMode("raw");
            state.setRawText("{ nope");
            state.validateRaw();
            expect(state.rawError).toBe("This is not valid JSON.");
        });

        it("commitRaw with invalid text keeps its error and cancels the pending validation", () => {
            const state = createState();
            state.setMode("raw");
            state.setRawText("{ nope");
            state.commitRaw();
            expect(state.rawError).toBe("This is not valid JSON.");

            state.rawError = null;
            vi.advanceTimersByTime(1000);
            expect(state.rawError).toBeNull();
        });

        it("dispose cancels the pending validation", () => {
            const state = createState();
            state.setMode("raw");
            state.setRawText("{ nope");
            state.dispose();
            vi.advanceTimersByTime(1000);
            expect(state.rawError).toBeNull();
        });

        it("setMode, sync and reset cancel the pending validation", () => {
            const state = createState();
            state.setMode("raw");
            state.setRawText("{ nope");
            state.setMode("conditions");
            vi.advanceTimersByTime(1000);
            expect(state.rawError).toBeNull();

            state.setMode("raw");
            state.setRawText("{ nope");
            state.sync({ title: "Z" });
            vi.advanceTimersByTime(1000);
            expect(state.rawError).toBeNull();

            state.setRawText("{ nope");
            state.reset();
            vi.advanceTimersByTime(1000);
            expect(state.rawError).toBeNull();
        });
    });
});
