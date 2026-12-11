// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import { observer } from "mobx-react-lite";
import { ListQueryState } from "./ListQueryState.js";
import type { RawWhereEditorProps } from "./RawWhereEditor.js";
import { RawWhereEditor } from "./RawWhereEditor.js";

/* No SVG transform in the test runner. */
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check_circle.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning_amber.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));

afterEach(() => {
    cleanup();
});

const renderEditor = (overrides: Partial<RawWhereEditorProps> = {}): RawWhereEditorProps => {
    const props: RawWhereEditorProps = {
        text: '{\n  "title": "A"\n}',
        error: null,
        serverErrors: [],
        readOnly: false,
        onChange: vi.fn(),
        onBlur: vi.fn(),
        ...overrides
    };
    render(
        <AdminUiProvider>
            <RawWhereEditor {...props} />
        </AdminUiProvider>
    );
    return props;
};

const textarea = (): HTMLTextAreaElement =>
    screen.getByRole("textbox", { name: "Raw filter (JSON)" }) as HTMLTextAreaElement;

describe("RawWhereEditor", () => {
    it("shows the text in six rows and reports changes and blur", () => {
        const props = renderEditor();
        expect(textarea().value).toBe('{\n  "title": "A"\n}');
        expect(textarea().rows).toBe(6);

        fireEvent.change(textarea(), { target: { value: "{}" } });
        fireEvent.blur(textarea());

        expect(props.onChange).toHaveBeenCalledWith("{}");
        expect(props.onBlur).toHaveBeenCalled();
    });

    it("shows the parse error, the server errors and the note", () => {
        renderEditor({
            error: "This is not valid JSON.",
            serverErrors: ["where.AND.0.region: Unknown field."],
            note: "These conditions can't be shown as a list. Edit them here."
        });
        expect(screen.getByText("This is not valid JSON.")).toBeTruthy();
        expect(screen.getByText("where.AND.0.region: Unknown field.")).toBeTruthy();
        expect(
            screen.getByText("These conditions can't be shown as a list. Edit them here.")
        ).toBeTruthy();
    });

    it("is disabled when read-only", () => {
        renderEditor({ readOnly: true });
        expect(textarea().disabled).toBe(true);
    });

    describe("with a ListQueryState", () => {
        beforeEach(() => {
            vi.useFakeTimers();
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        const Connected = observer(({ state }: { state: ListQueryState }) => (
            <AdminUiProvider>
                <RawWhereEditor
                    text={state.rawText}
                    error={state.rawError}
                    serverErrors={[]}
                    readOnly={false}
                    onChange={text => state.setRawText(text)}
                    onBlur={() => state.commitRaw()}
                />
            </AdminUiProvider>
        ));

        it("shows the parse error 400 ms after typing without blur; applies only on blur", () => {
            const state = new ListQueryState({ extractFolder: false, matchFixed: null });
            state.sync({ title: "A" });
            state.setMode("raw");
            render(<Connected state={state} />);

            fireEvent.change(textarea(), { target: { value: "{ nope" } });
            expect(screen.queryByText("This is not valid JSON.")).toBeNull();
            act(() => {
                vi.advanceTimersByTime(400);
            });
            expect(screen.getByText("This is not valid JSON.")).toBeTruthy();

            fireEvent.change(textarea(), { target: { value: '{ "price_gte": 5 }' } });
            act(() => {
                vi.advanceTimersByTime(400);
            });
            expect(screen.queryByText("This is not valid JSON.")).toBeNull();
            expect(state.written().where).toEqual({ title: "A" });

            fireEvent.blur(textarea());
            expect(state.written().where).toEqual({ price_gte: 5 });
        });
    });
});
