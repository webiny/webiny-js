import React from "react";
import { it, describe, expect, vi } from "vitest";
import { SelectPresenter } from "./SelectPresenter.js";

describe("SelectPresenter", () => {
    const onValueChange = vi.fn();

    it("should return the compatible `vm.selectRoot` based on props", () => {
        const onValueChange = vi.fn();

        // `value`
        {
            const presenter = new SelectPresenter();
            presenter.init({ onValueChange, value: "Custom value" });
            expect(presenter.vm.selectRoot.value).toEqual("Custom value");
        }

        {
            // default: no props
            const presenter = new SelectPresenter();
            presenter.init({ onValueChange });
            expect(presenter.vm.selectRoot.value).toEqual("");
        }
    });

    it("should return the compatible `vm.selectTrigger` based on props", () => {
        const onValueChange = vi.fn();

        // `placeholder`
        {
            const presenter = new SelectPresenter();
            presenter.init({ onValueChange, placeholder: "Custom placeholder" });
            expect(presenter.vm.selectTrigger.placeholder).toEqual("Custom placeholder");
        }

        // `displayResetAction`
        {
            const presenter = new SelectPresenter();
            presenter.init({ onValueChange, displayResetAction: false });
            expect(presenter.vm.selectTrigger.displayResetAction).toEqual(false);
        }

        {
            // default: no props
            const presenter = new SelectPresenter();
            presenter.init({ onValueChange });
            expect(presenter.vm.selectTrigger.placeholder).toEqual("Select an option");
            expect(presenter.vm.selectTrigger.hasValue).toEqual(false);
        }
    });

    it("should return the compatible `vm.selectOptions` based on props", () => {
        // with `options` as string
        {
            const presenter = new SelectPresenter();
            presenter.init({ onValueChange, options: ["Option 1", "Option 2"] });
            expect(presenter.vm.selectOptions.options).toEqual([
                {
                    value: "Option 1",
                    label: "Option 1",
                    options: [],
                    disabled: false,
                    separator: false
                },
                {
                    value: "Option 2",
                    label: "Option 2",
                    options: [],
                    disabled: false,
                    separator: false
                }
            ]);
        }

        // with `options` as formatted options
        {
            const presenter = new SelectPresenter();
            presenter.init({
                onValueChange,
                options: [
                    {
                        value: "option-1",
                        label: "Option 1"
                    },
                    {
                        value: "option-2",
                        label: "Option 2",
                        options: [
                            {
                                value: "option-3",
                                label: "Option 3",
                                options: [{ value: "option-4", label: "Option 4" }]
                            }
                        ]
                    },
                    {
                        value: "option-5",
                        label: "Option 5",
                        disabled: true
                    },
                    {
                        value: "option-6",
                        label: "Option 6",
                        separator: true
                    }
                ]
            });
            expect(presenter.vm.selectOptions.options).toEqual([
                {
                    value: "option-1",
                    label: "Option 1",
                    options: [],
                    disabled: false,
                    separator: false
                },
                {
                    value: "option-2",
                    label: "Option 2",
                    options: [
                        {
                            value: "option-3",
                            label: "Option 3",
                            options: [
                                {
                                    value: "option-4",
                                    label: "Option 4",
                                    options: [],
                                    disabled: false,
                                    separator: false
                                }
                            ],
                            disabled: false,
                            separator: false
                        }
                    ],
                    disabled: false,
                    separator: false
                },
                {
                    value: "option-5",
                    label: "Option 5",
                    options: [],
                    disabled: true,
                    separator: false
                },
                {
                    value: "option-6",
                    label: "Option 6",
                    options: [],
                    disabled: false,
                    separator: true
                }
            ]);
        }
    });

    it("should call `onValueChange` callback when `changeValue` is called", () => {
        const presenter = new SelectPresenter();
        presenter.init({ onValueChange, value: "value" });
        presenter.changeValue("value-2");
        expect(onValueChange).toHaveBeenCalledWith("value-2");
    });

    it("should call `onValueChange` and `onValueReset` callbacks when `resetValue` is called", () => {
        const onValueReset = vi.fn();
        const presenter = new SelectPresenter();
        presenter.init({ onValueChange, onValueReset, value: "value" });
        presenter.resetValue();
        expect(onValueChange).toHaveBeenCalledWith("");
        expect(onValueReset).toHaveBeenCalled();
    });

    describe("option icons", () => {
        const swatch = React.createElement("span", { "data-testid": "swatch" });
        const nestedSwatch = React.createElement("span", { "data-testid": "nested" });

        it("should expose the icon of the selected option", () => {
            const presenter = new SelectPresenter();
            presenter.init({
                onValueChange,
                value: "red",
                options: [
                    { value: "red", label: "Red", icon: swatch },
                    { value: "blue", label: "Blue" }
                ]
            });
            expect(presenter.vm.selectTrigger.selectedIcon).toBe(swatch);
            expect(presenter.vm.selectOptions.options[0].icon).toBe(swatch);
        });

        it("should find the icon in nested options", () => {
            const presenter = new SelectPresenter();
            presenter.init({
                onValueChange,
                value: "green",
                options: [
                    {
                        label: "Group",
                        options: [{ value: "green", label: "Green", icon: nestedSwatch }]
                    }
                ]
            });
            expect(presenter.vm.selectTrigger.selectedIcon).toBe(nestedSwatch);
        });

        it("should return undefined when the selected option has no icon", () => {
            const presenter = new SelectPresenter();
            presenter.init({
                onValueChange,
                value: "blue",
                options: [
                    { value: "red", label: "Red", icon: swatch },
                    { value: "blue", label: "Blue" }
                ]
            });
            expect(presenter.vm.selectTrigger.selectedIcon).toBeUndefined();
            expect(presenter.vm.selectOptions.options[1]).not.toHaveProperty("icon");
        });

        it("should return undefined when nothing is selected", () => {
            const presenter = new SelectPresenter();
            presenter.init({
                onValueChange,
                options: [{ value: "red", label: "Red", icon: swatch }]
            });
            expect(presenter.vm.selectTrigger.selectedIcon).toBeUndefined();
        });
    });
});
