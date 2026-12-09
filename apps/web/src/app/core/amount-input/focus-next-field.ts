/** Attribute of the fields an Enter key chains through, in document order (inputs, then the button that submits). */
export const FIELD_ATTRIBUTE = "data-buddy-field";

/**
 * Moves the focus to the next enabled `[data-buddy-field]` element after `from`, in document order, so Enter chains
 * the inputs of a row, then the next row. Does nothing when `from` is the last one.
 */
export function focusNextField(from: HTMLElement): void {
    const fields = [...from.ownerDocument.querySelectorAll<HTMLElement>(`[${FIELD_ATTRIBUTE}]`)].filter(
        (field) => !field.hasAttribute("disabled") && field.getClientRects().length > 0
    );
    const index = fields.indexOf(from);
    const next = index === -1 ? undefined : fields[index + 1];
    next?.focus();
}
