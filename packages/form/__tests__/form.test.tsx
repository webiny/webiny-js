import { describe } from "vitest";
import { test } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { MockedFunction } from "vitest";
import { afterEach } from "vitest";
import React from "react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { act } from "@testing-library/react";
import { cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FormProps as BaseFormProps } from "~/index";
import type { BindComponentProps } from "~/index";
import type { FormAPI } from "~/index";
import { Form } from "~/index";
import { useBind } from "~/index";
import { Bind } from "~/index";
import { validation } from "@webiny/validation";

type FormProps = Omit<BaseFormProps, "children" | "onSubmit"> & {
    imperativeHandle?: React.RefObject<FormAPI>;
    onSubmit?(data: any): void;
    children?: React.ReactNode;
};

const EmptyForm = ({ children, data, onSubmit, imperativeHandle, ...props }: FormProps) => {
    const formData = data;

    return (
        <Form
            ref={imperativeHandle}
            data={formData}
            onSubmit={data => onSubmit && onSubmit(data)}
            {...props}
        >
            {({ form }) => (
                <div>
                    {children}
                    <button onClick={form.submit}>Submit</button>
                </div>
            )}
        </Form>
    );
};

const FormViewWithBind = ({ children, data, onSubmit, imperativeHandle, ...props }: FormProps) => {
    const formData = data || { name: "empty name" };

    return (
        <Form
            ref={imperativeHandle}
            data={formData}
            onSubmit={data => onSubmit && onSubmit(data)}
            {...props}
        >
            {({ Bind, form }) => (
                <div>
                    <Bind name={"name"}>
                        {({ value, onChange }) => (
                            <div>
                                <label htmlFor={"name"}>Name</label>
                                <input
                                    id={"name"}
                                    value={value || ""}
                                    onChange={e => onChange(e.target.value)}
                                />
                            </div>
                        )}
                    </Bind>
                    {children}
                    <button onClick={form.submit}>Submit</button>
                </div>
            )}
        </Form>
    );
};

const Input = (bindProps: BindComponentProps & { "data-testid"?: string }) => {
    const { name } = bindProps;
    const { value, onChange, validate, validation, disabled } = useBind(bindProps);

    return (
        <div>
            <label htmlFor={bindProps.name}>{bindProps.name}</label>
            <input
                id={bindProps.name}
                value={value || ""}
                data-testid={bindProps["data-testid"] || bindProps.name}
                onBlur={async e => {
                    e.persist();
                    validate();
                }}
                onChange={e => onChange(e.target.value)}
            />
            {disabled ? <div data-testid={"is-disabled"} /> : null}
            {validation.isValid === false ? (
                <div data-testid={`${name}:validation-error`}>{validation.message}</div>
            ) : null}
            {validation.isValid === true ? (
                <div data-testid={`${name}:validation-success`}>Valid!</div>
            ) : null}
        </div>
    );
};

const FormViewWithHooks = ({
    children = null,
    data,
    onSubmit,
    imperativeHandle,
    ...props
}: FormProps) => {
    const formData = data || { name: "empty name" };

    return (
        <Form
            ref={imperativeHandle}
            data={formData}
            onSubmit={data => onSubmit && onSubmit(data)}
            {...props}
        >
            {({ form }) => (
                <div>
                    <Input name={"name"} />
                    {children}
                    <button onClick={form.submit}>Submit</button>
                </div>
            )}
        </Form>
    );
};

const assert = async (view: React.ReactElement, onSubmit: MockedFunction<any>) => {
    render(view);
    const user = userEvent.setup();
    const submitBtn = screen.getByRole("button", { name: /submit/i });
    const nameInput = screen.getByLabelText(/name/i);

    // Submit form without any user input.
    await user.click(submitBtn);
    await waitFor(() => onSubmit.mock.calls.length === 1);
    expect(onSubmit).toHaveBeenLastCalledWith({ name: "empty name" });

    // Take user input, then submit.
    await user.clear(nameInput);
    await user.type(nameInput, "Webiny");
    await user.click(submitBtn);
    await waitFor(() => onSubmit.mock.calls.length === 2);
    expect(onSubmit).toHaveBeenLastCalledWith({ name: "Webiny" });
};

describe("Form", () => {
    afterEach(() => {
        cleanup();
    });

    test("should call `onSubmit` callback with correct field values using `<Bind>`", async () => {
        const onSubmit = vi.fn();
        await assert(<FormViewWithBind onSubmit={onSubmit} />, onSubmit);
    });

    test("should call `onSubmit` callback with correct field values using `useBind()`", async () => {
        const onSubmit = vi.fn();
        await assert(<FormViewWithHooks onSubmit={onSubmit} />, onSubmit);
    });

    test("should render validation error specified via the `invalidFields` prop", async () => {
        const onSubmit = vi.fn();
        const { rerender } = render(<FormViewWithHooks onSubmit={onSubmit} />);

        // anchor
        expect(screen.queryByTestId("name:validation-error")).toBeNull();

        // pivot
        rerender(
            <FormViewWithHooks onSubmit={onSubmit} invalidFields={{ name: "Not a valid field!" }} />
        );

        await waitFor(() => new Promise(resolve => setTimeout(resolve, 20)));

        expect(screen.queryByText("Not a valid field!")).toBeTruthy();
    });

    test("should validate data on form submit", async () => {
        const user = userEvent.setup();
        const onSubmit = vi.fn();
        const onInvalid = vi.fn();

        const formElement = (
            <FormViewWithHooks onSubmit={onSubmit} onInvalid={onInvalid}>
                <Input name={"price"} validators={validation.create("required,gt:100")} />
            </FormViewWithHooks>
        );

        const { rerender } = render(formElement);

        const submitBtn = screen.getByRole("button", { name: /submit/i });

        // anchor
        expect(screen.queryByTestId("price:validation-error")).toBeNull();
        expect(screen.queryByTestId("price:validation-success")).toBeNull();

        // pivot 1 - submit a form without any user input
        {
            await user.click(submitBtn);
            await waitFor(() => onInvalid.mock.calls.length > 0);
            rerender(formElement);
            const errorElement = screen.queryByTestId("price:validation-error");
            expect(onSubmit).toHaveBeenCalledTimes(0);
            expect(onInvalid).toHaveBeenCalledTimes(1);
            expect(errorElement).toBeTruthy();
            expect(errorElement!.innerHTML).toBe("Value is required.");
        }

        // pivot 2 - enter a partially valid value
        {
            onInvalid.mockReset();
            const priceInput = screen.getByTestId("price");
            await user.type(priceInput, "100");
            await user.click(submitBtn);
            await waitFor(() => onInvalid.mock.calls.length > 0);
            rerender(formElement);
            const errorElement = screen.queryByTestId("price:validation-error");
            expect(onSubmit).toHaveBeenCalledTimes(0);
            expect(onInvalid).toHaveBeenCalledTimes(1);
            expect(errorElement).toBeTruthy();
            expect(errorElement!.innerHTML).toBe("Value needs to be greater than 100.");
        }

        // pivot 3 - enter a valid value
        {
            onInvalid.mockReset();
            const priceInput = screen.getByTestId("price");
            await user.type(priceInput, "200");
            // On blur, we expect validation to be triggered, and success message to be rendered.
            fireEvent.blur(priceInput);
            const successElement1 = screen.queryByTestId("price:validation-success");
            expect(successElement1).toBeTruthy();
            expect(successElement1!.innerHTML).toBe("Valid!");

            // On submit, we expect the whole form to successfully validate and reset to "pristine" state.
            await user.click(submitBtn);
            await waitFor(() => onSubmit.mock.calls.length > 0);
            rerender(formElement);
            const successElement2 = screen.queryByTestId("price:validation-success");
            const errorElement = screen.queryByTestId("price:validation-error");
            expect(onSubmit).toHaveBeenCalledTimes(1);
            expect(onInvalid).toHaveBeenCalledTimes(0);
            expect(successElement2).toBeNull();
            expect(errorElement).toBeNull();
        }
    });

    test("should validate data change immediately, without form submission", async () => {
        const onInvalid = vi.fn();

        const formElement = (
            <FormViewWithHooks onInvalid={onInvalid} validateOnFirstSubmit={false}>
                <Input name={"price"} validators={validation.create("required,gt:100")} />
            </FormViewWithHooks>
        );

        const { rerender } = render(formElement);

        // anchor
        expect(screen.queryByTestId("price:validation-error")).toBeNull();
        expect(screen.queryByTestId("price:validation-success")).toBeNull();

        // pivot - enter an invalid value
        {
            const priceInput = screen.getByTestId("price");
            fireEvent.blur(priceInput);
            await waitFor(() => false);
            rerender(formElement);
            const errorElement = screen.queryByTestId("price:validation-error");
            expect(errorElement).toBeTruthy();
            expect(errorElement!.innerHTML).toBe("Value is required.");
        }
    });

    test("should submit form when Enter is pressed (if `submitOnEnter` prop is set)", async () => {
        const onSubmit = vi.fn();

        const hitEnter = () => {
            const inputElement = screen.getByTestId("name");
            fireEvent.keyDown(inputElement, { key: "Enter", code: "Enter", charCode: 13 });
        };

        const { rerender } = render(<FormViewWithHooks onSubmit={onSubmit} />);
        hitEnter();

        await waitFor(() => onSubmit.mock.calls.length === 0);

        rerender(<FormViewWithHooks onSubmit={onSubmit} submitOnEnter />);
        hitEnter();

        await waitFor(() => onSubmit.mock.calls.length > 0);
        expect(onSubmit).toHaveBeenLastCalledWith({ name: "empty name" });
    });

    test("should execute the `onChange` callback whenever data is changed", async () => {
        const onChange = vi.fn();
        const user = userEvent.setup();

        const formElement = (
            <FormViewWithHooks onChange={onChange}>
                <Input name={"price"} />
            </FormViewWithHooks>
        );
        render(formElement);

        const priceInput = screen.getByTestId("price");
        await user.type(priceInput, "100");
        expect(onChange).toHaveBeenCalledTimes(3);
        await user.type(priceInput, "200");
        expect(onChange).toHaveBeenCalledTimes(6);

        const [formData] = onChange.mock.calls[onChange.mock.calls.length - 1];
        expect(formData).toEqual({ name: "empty name", price: "100200" });
    });

    test("should disable all fields if Form is disabled", async () => {
        const { queryByTestId } = render(<FormViewWithHooks disabled />);

        expect(queryByTestId("is-disabled")).toBeTruthy();
    });

    test("should set new data through props", async () => {
        const onSubmit = vi.fn();

        const { rerender } = render(<EmptyForm onSubmit={onSubmit} data={{}} />);

        const user = userEvent.setup();
        const submitBtn = screen.getByRole("button", { name: /submit/i });

        await user.click(submitBtn);

        expect(onSubmit).toHaveBeenLastCalledWith({});

        rerender(<EmptyForm onSubmit={onSubmit} data={{ email: "test@example.com" }} />);

        /**
         * Internally, form presenter is update via a requestAnimationFrame, so we need to wait for it.
         */
        await new Promise(resolve => requestAnimationFrame(resolve));

        await user.click(submitBtn);

        await waitFor(() => onSubmit.mock.calls.length > 0);
        expect(onSubmit).toHaveBeenLastCalledWith({ email: "test@example.com" });
    });

    test("should set default field value on first render cycle", async () => {
        const ref = React.createRef<FormAPI>();
        const onSubmit = vi.fn();

        render(
            <EmptyForm onSubmit={onSubmit} imperativeHandle={ref}>
                <Bind name={"folder"} defaultValue={{ id: "root" }}>
                    {({ value }) => <div data-testid={"folderId"}>{value.id}</div>}
                </Bind>
            </EmptyForm>
        );

        await new Promise(resolve => setTimeout(resolve, 20));

        // Assert
        await act(() => ref.current?.submit());
        await waitFor(() => onSubmit.mock.calls.length > 0);

        expect(onSubmit).toHaveBeenLastCalledWith({ folder: { id: "root" } });

        const folderDiv = screen.getByTestId("folderId");
        expect(folderDiv).toBeTruthy();
        expect(folderDiv.innerHTML).toEqual("root");
    });

    test("should submit the form using imperative handle", async () => {
        const user = userEvent.setup();
        const ref = React.createRef<FormAPI>();
        const onSubmit = vi.fn();

        render(<FormViewWithHooks onSubmit={onSubmit} imperativeHandle={ref} />);

        // Assert
        await act(() => ref.current?.submit());
        await waitFor(() => onSubmit.mock.calls.length > 0);
        expect(onSubmit).toHaveBeenLastCalledWith({ name: "empty name" });

        // Pivot
        onSubmit.mockReset();
        const nameInput = screen.getByTestId("name");
        await user.clear(nameInput);
        await user.type(nameInput, "John");

        // Assert
        await act(() => ref.current?.submit());
        await waitFor(() => onSubmit.mock.calls.length > 0);
        expect(onSubmit).toHaveBeenLastCalledWith({ name: "John" });
    });

    // TODO: Implement the following tests
    // test.skip("should validate using async validators", async () => {});
    // test.skip("should reset validation status when field goes from valid to invalid value", async () => {});
    // test.skip("should re-register all fields when new `data` is set (default values must be applied)", async () => {});
});
