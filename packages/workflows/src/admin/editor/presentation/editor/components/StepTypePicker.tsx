import React from "react";
import { Dialog } from "@webiny/admin-ui";
import { StepTypeCard } from "~/admin/editor/presentation/editor/components/StepTypeCard.js";
import { List } from "@webiny/admin-ui";
import type { StepTypeOption } from "~/admin/editor/model/StepTypeOptions.js";

export interface StepTypePickerProps {
    options: StepTypeOption[];
    onPick(type: string): void;
    onClose(): void;
}

export const StepTypePicker = ({ options, onPick, onClose }: StepTypePickerProps) => {
    return (
        <Dialog
            open={true}
            onOpenChange={open => {
                if (!open) {
                    onClose();
                }
            }}
            size="lg"
            title="Add step"
            description="Choose who or what does this step. You can't change the type later."
        >
            <div className="pt-sm pb-lg">
                <List>
                    {options.map(option => (
                        <StepTypeCard key={option.type} option={option} onPick={onPick} />
                    ))}
                </List>
            </div>
        </Dialog>
    );
};
