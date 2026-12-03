
export class PdfTextEditRenderer {

    constructor(manager) {
        this.manager = manager;
        this.elements = [];
    }

    render(pageNumber, viewport) {
        this.clear();

        if (!viewport) {
            return;
        }

        const layer =
            this.manager.app.ui.elements.annotationLayer;

        if (!layer) {
            return;
        }

        const edits =
            this.manager.getPageEdits(pageNumber);

        for (const edit of edits) {
            this.renderEdit(layer, viewport, edit);
        }
    }

    renderEdit(layer, viewport, edit) {
        for (const rectangle of edit.rectangles) {
            const topLeft =
                viewport.convertToViewportPoint(
                    rectangle.x,
                    rectangle.y + rectangle.height
                );

            const bottomRight =
                viewport.convertToViewportPoint(
                    rectangle.x + rectangle.width,
                    rectangle.y
                );

            const cover =
                document.createElement("div");

            cover.className =
                "pdf-text-edit-preview";

            cover.dataset.editId = edit.id;

            cover.style.left =
                Math.min(topLeft[0], bottomRight[0]) + "px";

            cover.style.top =
                Math.min(topLeft[1], bottomRight[1]) + "px";

            cover.style.width =
                Math.abs(bottomRight[0] - topLeft[0]) + "px";

            cover.style.height =
                Math.abs(bottomRight[1] - topLeft[1]) + "px";

            layer.appendChild(cover);

            this.elements.push(cover);
        }

        if (!edit.replacement.trim()) {
            return;
        }

        const bounds = edit.bounds;

        const topLeft =
            viewport.convertToViewportPoint(
                bounds.x,
                bounds.y + bounds.height
            );

        const bottomRight =
            viewport.convertToViewportPoint(
                bounds.x + bounds.width,
                bounds.y
            );

        const text =
            document.createElement("div");

        text.className =
            "pdf-text-edit-preview-text";

        text.dataset.editId = edit.id;

        text.textContent = edit.replacement;

        text.style.left =
            Math.min(topLeft[0], bottomRight[0]) + "px";

        text.style.top =
            Math.min(topLeft[1], bottomRight[1]) + "px";

        text.style.width =
            Math.abs(bottomRight[0] - topLeft[0]) + "px";

        text.style.height =
            Math.abs(bottomRight[1] - topLeft[1]) + "px";

        const fontSize =
            Math.max(4, bounds.height * viewport.scale * 0.72);

        text.style.fontSize = fontSize + "px";
        text.style.lineHeight = "1.2";

        layer.appendChild(text);

        this.elements.push(text);
    }

    clear() {
        for (const element of this.elements) {
            element.remove();
        }

        this.elements = [];
    }
}
