import React from "react";
import { ProgressBar } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { TenantMovePanelPresenter } from "../abstractions.js";
import { MoveSection } from "./MoveSection.js";

interface MoveCopyProps {
    presenter: TenantMovePanelPresenter.Interface;
}

export const MoveCopy = createReactiveComponent(function MoveCopy({ presenter }: MoveCopyProps) {
    const copy = presenter.vm.move?.copy;

    if (!copy) {
        return null;
    }

    return (
        <MoveSection title={"Copied data"}>
            {copy.percent !== null ? (
                <ProgressBar
                    value={copy.percent}
                    valuePosition={"end"}
                    getValueLabel={value => `${value}%`}
                    aria-label={"Copied data"}
                />
            ) : null}
            <Text as={"div"}>{copy.amount}</Text>
            <ul className={"flex flex-col gap-xs list-none p-0 m-0"}>
                {copy.kinds.map(({ kind, label, amount }) => (
                    <li key={kind} className={"flex justify-between gap-md"}>
                        <Text as={"div"} size={"sm"} className={"first-letter:uppercase"}>
                            {label}
                        </Text>
                        <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                            {amount}
                        </Text>
                    </li>
                ))}
            </ul>
        </MoveSection>
    );
});
