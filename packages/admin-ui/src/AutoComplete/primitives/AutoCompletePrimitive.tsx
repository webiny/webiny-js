import type { KeyboardEvent } from "react";
import React from "react";
import { Command } from "~/Command/index.js";
import { PopoverPrimitive } from "~/Popover/index.js";
import type { InputPrimitiveProps } from "~/Input/index.js";
import { useAutoComplete } from "./useAutoComplete.js";
import { AutoCompleteInputIcons } from "./components/index.js";
import { AutoCompleteList } from "./components/index.js";
import type { AutoCompleteOption } from "../domains/index.js";
import { makeDecoratable } from "~/utils.js";
import type { IconElement } from "~/Icon/index.js";

interface AutoCompletePrimitiveProps {
    /**
     * Indicates if the reset action should be displayed.
     */
    displayResetAction?: boolean;
    /**
     * Indicates if the field is disabled.
     */
    disabled?: boolean;
    /**
     * Message to display when there are no options.
     */
    emptyMessage?: React.ReactNode;
    /**
     * Message to display when there are no options loaded or selected.
     * Use it to invite the user to interact with the autocomplete by typing a value.
     */
    initialMessage?: React.ReactNode;
    /**
     * Reference to the input element.
     */
    inputRef?: React.Ref<HTMLInputElement>;
    /**
     * Indicates if the input field is invalid.
     * Refer to `InputPrimitiveProps["invalid"]` for possible values.
     */
    invalid?: InputPrimitiveProps["invalid"];
    /**
     * Accessible label for the command menu. Not shown visibly.
     */
    label?: string;
    /**
     * Indicates if the autocomplete is loading options.
     */
    loading?: boolean;
    /**
     * Message to display while loading options.
     */
    loadingMessage?: React.ReactNode;
    /**
     * Callback triggered when the open state changes.
     */
    onOpenChange?: (open: boolean) => void;
    /**
     * Callback triggered to reset the value.
     */
    onValueReset?: () => void;
    /**
     * Callback triggered when a value has been searched by the user.
     */
    onValueSearch?: (value: string) => void;
    /**
     * Callback triggered when the value changes.
     */
    onValueChange: (value: string) => void;
    /**
     * List of options for the autocomplete.
     */
    options?: AutoCompleteOption[];
    /**
     * Custom renderer for the options.
     */
    optionRenderer?: (item: any, index: number) => React.ReactNode;
    /**
     * Placeholder text for the input field.
     */
    placeholder?: string;
    /**
     * Size of the input field.
     * Refer to `InputPrimitiveProps["size"]` for possible values.
     */
    size?: InputPrimitiveProps["size"];
    /**
     * Filter the options by the typed text on the client. Defaults to `true`.
     * Set to `false` when `onValueSearch` already returns the matching options,
     * so options matched on data other than their label are not dropped.
     */
    shouldFilter?: boolean;
    /**
     * Icon to be displayed at the start of the input field.
     */
    startIcon?: IconElement;
    /**
     * Variant of the input field.
     * Refer to `InputPrimitiveProps["variant"]` for possible values.
     */
    variant?: InputPrimitiveProps["variant"];
    /**
     * Optional selected item.
     */
    value?: string;
}

const DecoratableAutoCompletePrimitive = (props: AutoCompletePrimitiveProps) => {
    const {
        vm,
        setListOpenState,
        setSelectedOption,
        searchOption,
        resetSelectedOption,
        showSelectedOption
    } = useAutoComplete(props);

    const handleKeyDown = React.useCallback(
        (event: KeyboardEvent<HTMLDivElement>) => {
            if (props.disabled) {
                return;
            }

            if (event.key.toLowerCase() === "escape") {
                setListOpenState(false);
            } else {
                setListOpenState(true);
            }
        },
        [props.disabled, setListOpenState]
    );

    const handleSelectOption = React.useCallback(
        (value: string) => {
            setSelectedOption(value);
            setListOpenState(false);
        },
        [setSelectedOption, setListOpenState]
    );

    const handleOnBlur = React.useCallback(() => {
        setListOpenState(false);
        showSelectedOption();
    }, [setListOpenState]);

    return (
        <PopoverPrimitive open={vm.optionsListVm.open} onOpenChange={() => setListOpenState(true)}>
            <Command
                // No `String()`: without a label it named the combobox "undefined".
                label={props.label}
                shouldFilter={props.shouldFilter}
                onKeyDown={handleKeyDown}
            >
                <PopoverPrimitive.Trigger asChild>
                    <span>
                        <Command.Input
                            inputRef={props.inputRef}
                            value={vm.inputVm.value}
                            onValueChange={searchOption}
                            placeholder={vm.inputVm.placeholder}
                            size={props.size}
                            variant={props.variant}
                            disabled={props.disabled}
                            invalid={props.invalid}
                            startIcon={props.startIcon}
                            endIcon={
                                <AutoCompleteInputIcons
                                    inputSize={props.size}
                                    inputVariant={props.variant}
                                    displayResetAction={vm.inputVm.displayResetAction}
                                    disabled={props.disabled}
                                    loading={props.loading}
                                    onResetValue={resetSelectedOption}
                                    onOpenChange={() => setListOpenState(!vm.optionsListVm.open)}
                                />
                            }
                            onBlur={handleOnBlur}
                            onFocus={() => setListOpenState(true)}
                        />
                    </span>
                </PopoverPrimitive.Trigger>
                <PopoverPrimitive.Content
                    style={{ minWidth: "var(--radix-popover-trigger-width)" }}
                    onOpenAutoFocus={e => e.preventDefault()}
                >
                    <AutoCompleteList
                        options={vm.optionsListVm.options}
                        onOptionSelect={handleSelectOption}
                        empty={vm.optionsListVm.empty}
                        loading={props.loading}
                        loadingMessage={vm.optionsListVm.loadingMessage}
                        emptyMessage={vm.optionsListVm.emptyMessage}
                        optionRenderer={props.optionRenderer}
                    />
                </PopoverPrimitive.Content>
            </Command>
        </PopoverPrimitive>
    );
};

const AutoCompletePrimitive = makeDecoratable(
    "AutoCompletePrimitive",
    DecoratableAutoCompletePrimitive
);

export { AutoCompletePrimitive, type AutoCompletePrimitiveProps };
