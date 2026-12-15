import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { AutoComplete } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { ReviewerPickerPresenter } from "../abstractions.js";
import { ReviewerOptionRow } from "./ReviewerOptionRow.js";

export interface ReviewerPickerProps {
    presenter: ReviewerPickerPresenter.Interface;
    label?: string;
    showLabel?: boolean;
    hint?: string;
}

export const ReviewerPicker = createReactiveComponent(function ReviewerPicker(
    props: ReviewerPickerProps
) {
    const { presenter, label, showLabel, hint } = props;
    const { vm } = presenter;

    let emptyMessage: React.ReactNode = vm.emptyMessage;
    if (vm.error !== null) {
        emptyMessage = (
            <div className={"flex flex-col items-center gap-xs"}>
                <Text size={"sm"}>{vm.error}</Text>
                <Button
                    variant={"tertiary"}
                    size={"sm"}
                    text={"Try again"}
                    onClick={() => presenter.retry()}
                />
            </div>
        );
    }

    const options = vm.options.map(option => {
        return {
            label: option.label,
            value: option.value,
            disabled: option.disabled,
            item: option
        };
    });

    return (
        <div role={"group"} aria-label={showLabel ? undefined : label}>
            <AutoComplete
                label={showLabel ? label : undefined}
                required={showLabel ? true : undefined}
                note={hint}
                placeholder={"Search people"}
                size={"md"}
                displayResetAction={vm.value !== null}
                options={options}
                value={vm.value ?? undefined}
                loading={vm.loading}
                loadingMessage={"Searching…"}
                emptyMessage={emptyMessage}
                initialMessage={emptyMessage}
                optionRenderer={option => <ReviewerOptionRow option={option} />}
                onValueSearch={query => presenter.search(query)}
                onValueChange={id => presenter.select(id)}
            />
        </div>
    );
});
