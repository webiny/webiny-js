import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { ReactComponent as LanguageIcon } from "@webiny/icons/language.svg";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";

const LANGUAGE_COPIES_TEXT = "Language copies";

export interface LanguageCopiesButtonProps {
    presenter: MenuEditorPresenter.Interface;
}

export const LanguageCopiesButton = createReactiveComponent(
    ({ presenter }: LanguageCopiesButtonProps) => {
        const duplicating = presenter.vm.duplicating;
        const button = (
            <Button
                variant={"ghost"}
                size={"sm"}
                icon={<LanguageIcon />}
                text={LANGUAGE_COPIES_TEXT}
                disabled={duplicating}
                onClick={() => presenter.openLanguageCopies()}
            />
        );
        if (!duplicating) {
            return button;
        }
        return (
            <DisabledWithReason reason={SHARED_REASONS.duplicating}>{button}</DisabledWithReason>
        );
    }
);
