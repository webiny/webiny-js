import React from "react";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { TenantMovePanelPresenter } from "../abstractions.js";
import { MoveSection } from "./MoveSection.js";
import { StepIcon } from "./StepIcon.js";

interface MoveStepsProps {
    presenter: TenantMovePanelPresenter.Interface;
}

export const MoveSteps = createReactiveComponent(function MoveSteps({ presenter }: MoveStepsProps) {
    const steps = presenter.vm.move?.steps;

    if (!steps) {
        return null;
    }

    return (
        <MoveSection title={"Steps"}>
            <ol className={"flex flex-col gap-xs list-none p-0 m-0"}>
                {steps.map(step => (
                    <li
                        key={step.name}
                        className={"flex items-center gap-sm"}
                        aria-current={step.status === "running" ? "step" : undefined}
                    >
                        <StepIcon status={step.status} />
                        <Text as={"div"} className={"grow"}>
                            {step.label}
                        </Text>
                        <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                            {step.time ? `${step.statusLabel}, ${step.time}` : step.statusLabel}
                        </Text>
                    </li>
                ))}
            </ol>
        </MoveSection>
    );
});
