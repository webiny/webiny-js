import type { FC } from "react";
import React from "react";
import { TypographyAction } from "@webiny/lexical-editor";
import { LexicalEditorConfig } from "@webiny/lexical-editor";
import { FontColorAction } from "@webiny/lexical-editor";
import { Divider } from "@webiny/lexical-editor";
import { BoldAction } from "@webiny/lexical-editor";
import { ItalicAction } from "@webiny/lexical-editor";
import { UnderlineAction } from "@webiny/lexical-editor";
import { CodeHighlightAction } from "@webiny/lexical-editor";
import { NumberedListAction } from "@webiny/lexical-editor";
import { BulletListAction } from "@webiny/lexical-editor";
import { ImageAction } from "@webiny/lexical-editor";
import { LinkAction } from "@webiny/lexical-editor";
import { QuoteAction } from "@webiny/lexical-editor";
import { ImagesPlugin } from "@webiny/lexical-editor";
import { QuotePlugin } from "@webiny/lexical-editor";
import { CodeHighlightPlugin } from "@webiny/lexical-editor";
import { LinkPlugin } from "@webiny/lexical-editor";
import { ListPlugin } from "@webiny/lexical-editor";
import { TypographyPlugin } from "@webiny/lexical-editor";
import { FontColorPlugin } from "@webiny/lexical-editor";
import { TextAlignmentAction } from "@webiny/lexical-editor";
import { TypographyDropDown } from "~/admin/components/LexicalCmsEditor/TypographyDropDown.js";
import { CompositionScope } from "@webiny/react-composition";

const { ToolbarElement, Plugin } = LexicalEditorConfig;

export const LexicalEditorCmsPlugin: FC = () => {
    return (
        <CompositionScope name={"cms"} inherit={true}>
            <LexicalEditorConfig priority={"primary"}>
                <ToolbarElement name="fontColor" element={<FontColorAction />} />
                <ToolbarElement name="typography" element={<TypographyAction />} />
                <ToolbarElement name="textAlignment" element={<TextAlignmentAction />} />
                <ToolbarElement name="divider1" element={<Divider />} />
                <ToolbarElement name="boldAction" element={<BoldAction />} />
                <ToolbarElement name="italic" element={<ItalicAction />} />
                <ToolbarElement name="underline" element={<UnderlineAction />} />
                <ToolbarElement name="codeHighlight" element={<CodeHighlightAction />} />
                <ToolbarElement name="divider2" element={<Divider />} />
                <ToolbarElement name="numberedList" element={<NumberedListAction />} />
                <ToolbarElement name="bulletList" element={<BulletListAction />} />
                <ToolbarElement name="divider" element={<Divider />} />
                <ToolbarElement name="image" element={<ImageAction />} />
                <ToolbarElement name="divider3" element={<Divider />} />
                <ToolbarElement name="link" element={<LinkAction />} />
                <ToolbarElement name="quote" element={<QuoteAction />} />
                <Plugin name={"fontColor"} element={<FontColorPlugin />} />
                <Plugin name={"list"} element={<ListPlugin />} />
                <Plugin name={"codeHighlight"} element={<CodeHighlightPlugin />} />
                <Plugin name={"typography"} element={<TypographyPlugin />} />
                <Plugin name={"link"} element={<LinkPlugin />} />
                <Plugin name={"images"} element={<ImagesPlugin />} />
                <Plugin name={"quote"} element={<QuotePlugin />} />
                <TypographyAction.TypographyDropDown element={<TypographyDropDown />} />
            </LexicalEditorConfig>
        </CompositionScope>
    );
};
