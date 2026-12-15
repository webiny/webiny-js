import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";
import type { MenuSettingsPresenter } from "~/admin/presentation/MenuEditor/MenuSettings/abstractions.js";

const IDENTIFIER_LABEL = "Identifier";
const LOCKED_NOTE =
    "Locked since the first build, so website code that loads this menu keeps working.";
const DUPLICATE_TEXT = "Duplicate as new menu";

export interface MenuSettingsLockedIdentifierProps {
    presenter: MenuSettingsPresenter.Interface;
}

export const MenuSettingsLockedIdentifier = createReactiveComponent(
    ({ presenter }: MenuSettingsLockedIdentifierProps) => {
        const identifier = presenter.vm.identifier;
        const reason = identifier.duplicateDisabledReason;
        const link = (
            <Button
                variant={"link"}
                text={DUPLICATE_TEXT}
                disabled={reason !== null}
                onClick={() => presenter.openDuplicate()}
            />
        );
        return (
            <div className={"flex flex-col gap-sm"}>
                <Input
                    variant={"secondary"}
                    label={IDENTIFIER_LABEL}
                    note={LOCKED_NOTE}
                    value={identifier.value}
                    readOnly
                />
                <div>
                    {reason ? (
                        <DisabledWithReason reason={reason}>{link}</DisabledWithReason>
                    ) : (
                        link
                    )}
                </div>
            </div>
        );
    }
);
