import { DomUtils, parseDocument } from "htmlparser2";
import render from "dom-serializer";

export const postProcessHtml = (html: string) => {
    const document = parseDocument(html);

    // Replace <b> elements with their content (unwrap them)
    const boldElements = DomUtils.getElementsByTagName("b", document);
    for (const element of boldElements) {
        const children = [...element.children];
        for (const child of children) {
            DomUtils.prepend(element, child);
        }
        DomUtils.removeElement(element);
    }

    /*
     * These options make the output match the HTML serializer browsers use: the same escaped
     * characters, `disabled=""` instead of `disabled`, and `<path></path>` instead of `<path/>`.
     */
    return render(document, { encodeEntities: "utf8", emptyAttrs: true, selfClosingTags: false });
};
