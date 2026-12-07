import React from "react";
import { observer } from "mobx-react-lite";
import { Select } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { ReactComponent as LanguageIcon } from "@webiny/icons/language.svg";
import { Routes } from "~/admin/routes.js";
import type { IMenuEditorPresenter } from "../abstractions.js";

export interface LanguageSwitcherProps {
    presenter: IMenuEditorPresenter;
}

/**
 * The original and its copies (Decision 18); picking another opens its editor, through the leave
 * guard. The editor loads it again on the new route params (Decision 22).
 */
export const LanguageSwitcher = observer(({ presenter }: LanguageSwitcherProps) => {
    const { goToRoute } = useRouter();
    const { vm } = presenter;
    const current = vm.languageOptions.find(option => option.current);

    return (
        <Select
            variant={"ghost"}
            size={"md"}
            // Sized to its content so it sits right after the status tag.
            width={"auto"}
            startIcon={<LanguageIcon />}
            displayResetAction={false}
            value={current?.menuId}
            options={vm.languageOptions.map(option => ({
                label: option.label,
                value: option.menuId
            }))}
            onChange={menuId => {
                if (menuId && menuId !== current?.menuId) {
                    goToRoute(Routes.Editor, { menuId });
                }
            }}
        />
    );
});
