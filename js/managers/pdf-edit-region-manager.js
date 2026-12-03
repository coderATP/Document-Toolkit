
export class PdfEditRegionManager {

    constructor(app) {
        this.app = app;

        this.container = null;
        this.selectedTargetId = null;

        this.onSelect = null;
        this.onTextChange = null;

        this.regionCount = 0;
        this.activeRegion = null;
    }

    createContainer() {
        const canvas = this.app.ui.elements.pdfCanvas;
        const canvasContainer =
            this.app.ui.elements.canvasContainer;

        if (!canvas || !canvasContainer) {
            throw new Error(
                "PDF canvas container is unavailable."
            );
        }

        this.clear();

        const container = document.createElement("div");

        container.className = "pdf-edit-region-layer";

        Object.assign(container.style, {
            position: "absolute",
            top: "0",
            left: "0",
            width: canvas.style.width || canvas.width + "px",
            height: canvas.style.height || canvas.height + "px",
            zIndex: "10",
            overflow: "visible",
            pointerEvents: "none",
            userSelect: "none",
            WebkitUserSelect: "none"
        });

        canvasContainer.appendChild(container);

        this.container = container;

        return container;
    }

    render(targets, onSelect = null, onTextChange = null) {
        if (!Array.isArray(targets)) {
            throw new Error(
                "Invalid editable paragraph targets."
            );
        }

        // Commit the previous paragraph before rebuilding regions.
        if (this.activeRegion) {
            this.finishEditing();
        }

        const container =
            this.container || this.createContainer();

        container.replaceChildren();

        this.onSelect = onSelect;
        this.onTextChange = onTextChange;

        this.regionCount = 0;
        this.activeRegion = null;
        this.selectedTargetId = null;

        for (const target of targets) {
            if (
                !target ||
                (target.deleted && !target.modified)
            ) {
                continue;
            }

            this.createRegion(target);
        }

        console.info(
            "[Edit PDF] Paragraph regions:",
            this.regionCount
        );

        return this.regionCount;
    }

    createRegion(target) {
        const bounds = target.viewportBounds;

        if (
            !bounds ||
            !Number.isFinite(bounds.left) ||
            !Number.isFinite(bounds.top) ||
            !Number.isFinite(bounds.width) ||
            !Number.isFinite(bounds.height) ||
            bounds.width <= 0 ||
            bounds.height <= 0
        ) {
            return;
        }

        const region = document.createElement("div");

        region.className = "pdf-edit-region";
        region.dataset.targetId = target.id;

        region.setAttribute("role", "button");
        region.setAttribute(
            "aria-label",
            "Edit paragraph: " + target.currentText
        );

        region.title = "Tap to edit paragraph";

        Object.assign(region.style, {
            position: "absolute",
            display: "block",
            boxSizing: "border-box",
            margin: "0",
            padding: "0",
            left: bounds.left + "px",
            top: bounds.top + "px",
            width: Math.max(4, bounds.width) + "px",
            height: Math.max(4, bounds.height) + "px",
            border: "1.5px solid rgba(23, 105, 210, 0.9)",
            borderRadius: "2px",
            background: "rgba(23, 105, 210, 0.10)",
            color: "#111111",
            pointerEvents: "auto",
            cursor: "text",
            touchAction: "manipulation",
            WebkitTapHighlightColor: "transparent",
            outline: "none",
            overflow: "visible"
        });

        region.addEventListener("pointerdown", event => {
            event.stopPropagation();
        });

        region.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();

            this.selectTarget(target, region);
        });

        region._editTarget = target;
        region._editManager = this;

        this.container.appendChild(region);

        // Keep previously edited paragraphs visible after rerendering.
        if (target.modified) {
            this.applyTargetAppearance(target, region);
        }

        region._editTarget = target;
        region._editManager = this;

        this.regionCount++;
    }

    selectTarget(target, region) {
        if (
            this.activeRegion &&
            this.activeRegion !== region
        ) {
            this.finishEditing();
        }

        this.selectedTargetId = target.id;

        this.updateSelection();

        if (typeof this.onSelect === "function") {
            this.onSelect(target.id);
        }

        this.startEditing(target, region);
    }

    startEditing(target, region) {
        if (!target || !region) {
            return;
        }

        if (this.activeRegion === region) {
            return;
        }

        if (this.activeRegion) {
            this.finishEditing();
        }

        this.activeRegion = region;

        region._editTarget = target;
        region._editManager = this;

        region.textContent = target.currentText;
        region.contentEditable = "true";
        region.setAttribute("spellcheck", "false");

        this.applyTargetAppearance(target, region);

        region.style.zIndex = "2";
        region.style.height = "auto";
        region.style.minHeight =
            target.viewportBounds.height + "px";

        region.style.padding = "1px 2px";
        region.style.border = "2px solid #084fae";
        region.style.background = "#ffffff";
        region.style.cursor = "text";
        region.style.overflow = "visible";
        region.style.whiteSpace = "pre-wrap";
        region.style.overflowWrap = "break-word";
        region.style.outline = "none";
        region.style.userSelect = "text";
        region.style.WebkitUserSelect = "text";
        region.style.touchAction = "auto";

        region.focus();

        this.placeCaretAtEnd(region);

        region.addEventListener(
            "keydown",
            this.handleEditingKeydown
        );

        region.addEventListener(
            "blur",
            this.handleEditingBlur
        );
    }

    applyTargetAppearance(target, region) {
        const format = target.format || {};

        const pdfFontSize =
            Number(format.fontSize) ||
            Number(target.fontSize) ||
            12;

        const viewportScale =
            Number(target.viewportScale) || 1;

        // Convert PDF points into the current displayed CSS size.
        const displayFontSize =
            pdfFontSize * viewportScale;

        region.style.fontFamily =
            format.fontFamily ||
            target.fontFamily ||
            "Arial";

        region.style.fontSize =
            displayFontSize + "px";

        region.style.lineHeight =
            Math.max(1, displayFontSize * 1.2) + "px";

        region.style.fontWeight =
            format.bold ? "bold" : "normal";

        region.style.fontStyle =
            format.italic ? "italic" : "normal";

        region.style.textAlign =
            format.textAlign || "left";

        const decorations = [];

        if (format.underline) {
            decorations.push("underline");
        }

        if (
            format.strikethrough ||
            format.doubleStrikethrough
        ) {
            decorations.push("line-through");
        }

        region.style.textDecorationLine =
            decorations.length
                ? decorations.join(" ")
                : "none";

        region.style.textDecorationStyle =
            format.doubleStrikethrough
                ? "double"
                : "solid";
    }

    placeCaretAtEnd(element) {
        const selection = window.getSelection();

        if (!selection) {
            return;
        }

        const range = document.createRange();

        range.selectNodeContents(element);
        range.collapse(false);

        selection.removeAllRanges();
        selection.addRange(range);
    }

    handleEditingKeydown = event => {
        if (event.key === "Escape") {
            event.preventDefault();
            event.currentTarget.blur();
        }
    };

    handleEditingBlur = event => {
        this.finishEditing(event.currentTarget);
    };

    finishEditing(region = this.activeRegion) {
        if (!region || !region._editTarget) {
            return;
        }

        const target = region._editTarget;

        const text = region.innerText
            .replace(/\r/g, "")
            .replace(/\n$/, "");

        region.removeEventListener(
            "keydown",
            this.handleEditingKeydown
        );

        region.removeEventListener(
            "blur",
            this.handleEditingBlur
        );

        region.contentEditable = "false";

        // Commit even when the paragraph has been emptied.
        target.currentText = text;
        target.deleted = !text.trim();
        target.modified =
            text !== target.original.text;

        if (typeof this.onTextChange === "function") {
            this.onTextChange(target.id, text);
        }

        region.textContent = text;

        region.style.zIndex = "1";
        region.style.height = "auto";
        region.style.minHeight =
            target.viewportBounds.height + "px";

        region.style.padding = target.modified
            ? "1px 2px"
            : "0";

        region.style.background = target.modified
            ? "#ffffff"
            : "rgba(23, 105, 210, 0.10)";

        region.style.border = target.modified
            ? "2px solid #084fae"
            : "1.5px solid rgba(23, 105, 210, 0.9)";

        region.style.whiteSpace = "pre-wrap";
        region.style.overflowWrap = "break-word";
        region.style.userSelect = "none";
        region.style.WebkitUserSelect = "none";

        if (!target.modified) {
            region.textContent = "";
        }

        region._editTarget = target;
        region._editManager = this;

        if (this.activeRegion === region) {
            this.activeRegion = null;
        }
    }

    updateSelection() {
        if (!this.container) {
            return;
        }

        const regions =
            this.container.querySelectorAll(
                ".pdf-edit-region"
            );

        for (const region of regions) {
            if (region === this.activeRegion) {
                continue;
            }

            const selected =
                region.dataset.targetId ===
                this.selectedTargetId;

            region.style.border = selected
                ? "2px solid #084fae"
                : "1.5px solid rgba(23, 105, 210, 0.9)";

            if (!region._editTarget?.modified) {
                region.style.background = selected
                    ? "rgba(23, 105, 210, 0.20)"
                    : "rgba(23, 105, 210, 0.10)";
            }
        }
    }

    applyFormatting(targetId, property, value) {
        if (!this.container) {
            return false;
        }

        const region = this.container.querySelector(
            `[data-target-id="${targetId}"]`
        );

        if (!region) {
            return false;
        }

        const target =
            region._editTarget ||
            this.app.existingTextEditor?.model.getTarget(targetId);

        if (!target) {
            return false;
        }

        if (!target.format) {
            target.format = {};
        }

        target.format[property] = value;

        this.applyTargetAppearance(target, region);

        return true;
    }

    clearSelection() {
        if (this.activeRegion) {
            this.finishEditing();
        }

        this.selectedTargetId = null;
        this.updateSelection();
    }

    clear() {
        if (this.activeRegion) {
            this.finishEditing();
        }

        if (this.container) {
            this.container.remove();
            this.container = null;
        }

        this.selectedTargetId = null;
        this.onSelect = null;
        this.onTextChange = null;
        this.activeRegion = null;
        this.regionCount = 0;
    }

    destroy() {
        this.clear();
    }
}
