import type { TextNode } from "lexical";
import type { ThemeColorValue } from "@webiny/lexical-nodes";
import { $applyStylesToNode } from "@webiny/lexical-nodes";
import { $createFontColorNode } from "@webiny/lexical-nodes";

export function applyColorToNode(textNode: TextNode, color: ThemeColorValue) {
    const fontColorNode = $createFontColorNode(textNode.getTextContent(), color);
    $applyStylesToNode(fontColorNode, textNode);

    return textNode.replace(fontColorNode);
}
