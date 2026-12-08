import React, { useCallback } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import type { LexicalCommand } from "lexical";
import { Compose } from "@webiny/react-composition";
import { makeDecoratable } from "@webiny/react-composition";
import { FontColorActionContext } from "~/context/FontColorActionContext.js";
import type { FontColorPayload } from "@webiny/lexical-nodes";
import { $isFontColorNode } from "@webiny/lexical-nodes";
import { ADD_FONT_COLOR_COMMAND } from "@webiny/lexical-nodes";
import { ThemeColorValue } from "@webiny/lexical-nodes";
import { getSelectedNode } from "~/utils/getSelectedNode.js";
import { useDeriveValueFromSelection } from "~/hooks/useCurrentSelection.js";
import { useRichTextEditor } from "~/hooks/index.js";

export const FontColorPicker = makeDecoratable("FontColorPicker", (): React.JSX.Element | null => {
    useEffect(() => {
        console.log("Default FontColorPicker, please add your own component");
    }, []);
    return null;
});

interface FontActionColorPicker {
    element: React.JSX.Element;
}

const FontActionColorPicker = ({ element }: FontActionColorPicker): React.JSX.Element => {
    return <Compose component={FontColorPicker} with={() => () => element} />;
};

export type FontColorAction = React.ComponentType<unknown> & {
    ColorPicker: typeof FontActionColorPicker;
};

export const FontColorAction: FontColorAction = () => {
    const { editor } = useRichTextEditor();
    const fontColor = useDeriveValueFromSelection(({ rangeSelection }) => {
        if (!rangeSelection) {
            return undefined;
        }

        const node = getSelectedNode(rangeSelection);
        return $isFontColorNode(node) ? node.getColorStyle().color : undefined;
    });

    const onFontColorSelect = useCallback(
        (colorValue: string, themeColorName: string | undefined) => {
            editor.dispatchCommand<LexicalCommand<FontColorPayload>>(ADD_FONT_COLOR_COMMAND, {
                color: new ThemeColorValue(colorValue, themeColorName)
            });
        },
        []
    );

    const context = useMemo(
        () => ({
            value: fontColor ?? "#000",
            isDefault: fontColor === undefined,
            applyColor: onFontColorSelect
        }),
        [onFontColorSelect, fontColor]
    );

    return (
        <FontColorActionContext.Provider value={context}>
            <FontColorPicker />
        </FontColorActionContext.Provider>
    );
};

FontColorAction.ColorPicker = FontActionColorPicker;
