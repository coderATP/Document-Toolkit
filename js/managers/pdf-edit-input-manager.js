
export class PdfEditInputManager {
    constructor(app, onApply, onCancel) {
        this.app = app;
        this.onApply = onApply;
        this.onCancel = onCancel;

        this.container = null;
        this.textarea = null;
        this.target = null;
    }

    open(target) {
        if (!target) return;

        this.close(false);

        const canvasContainer = this.app.ui.elements.canvasContainer;

        if (!canvasContainer) {
            console.error("[Edit PDF] Canvas container not found.");
            return;
        }

        this.target = target;

        const panel = document.createElement("div");
        panel.className = "pdf-edit-input-panel";

        Object.assign(panel.style, {
            position: "absolute",
            zIndex: "20",
            width: "min(340px, calc(100% - 20px))",
            maxWidth: "340px",
            padding: "12px",
            boxSizing: "border-box",
            background: "#ffffff",
            border: "1px solid #b8c7e8",
            borderRadius: "10px",
            boxShadow: "0 4px 18px rgba(0,0,0,0.22)",
            color: "#172033"
        });

        const heading = document.createElement("div");
        heading.textContent = "Edit text";

        Object.assign(heading.style, {
            fontSize: "14px",
            fontWeight: "600",
            marginBottom: "8px"
        });

        const textarea = document.createElement("textarea");
        textarea.value = target.currentText;

        Object.assign(textarea.style, {
            display: "block",
            width: "100%",
            minHeight: "90px",
            maxHeight: "220px",
            resize: "vertical",
            boxSizing: "border-box",
            padding: "9px",
            border: "1px solid #aab8d0",
            borderRadius: "6px",
            outline: "none",
            font: "14px Arial, sans-serif",
            lineHeight: "1.4",
            color: "#172033",
            background: "#ffffff"
        });

        const actions = document.createElement("div");

        Object.assign(actions.style, {
            display: "flex",
            justifyContent: "flex-end",
            gap: "8px",
            marginTop: "10px"
        });

        const cancelButton = this.createButton(
            "Cancel",
            "#eef1f6",
            "#263248"
        );

        const applyButton = this.createButton(
            "Apply",
            "#174ea6",
            "#ffffff"
        );

        cancelButton.addEventListener("click", () => {
            this.close(false);
            this.onCancel?.();
        });

        applyButton.addEventListener("click", () => {
            const value = textarea.value;

            if (!value.trim()) {
                textarea.focus();
                return;
            }

            const editedTarget = this.target;
            this.close(false);
            this.onApply?.(editedTarget, value);
        });

        actions.append(cancelButton, applyButton);
        panel.append(heading, textarea, actions);
        canvasContainer.appendChild(panel);

        this.container = panel;
        this.textarea = textarea;

        this.positionPanel(target);

        requestAnimationFrame(() => {
            textarea.focus();
            textarea.setSelectionRange(
                textarea.value.length,
                textarea.value.length
            );
        });
    }

    createButton(label, background, color) {
        const button = document.createElement("button");

        button.type = "button";
        button.textContent = label;

        Object.assign(button.style, {
            padding: "7px 13px",
            border: "none",
            borderRadius: "6px",
            background,
            color,
            fontSize: "13px",
            fontWeight: "600",
            cursor: "pointer"
        });

        return button;
    }

    positionPanel(target) {
        if (!this.container || !target) return;

        const bounds = target.viewportBounds;
        const canvasContainer = this.app.ui.elements.canvasContainer;

        const panelWidth = Math.min(
            340,
            Math.max(180, canvasContainer.clientWidth - 20)
        );

        const panelHeight = this.container.offsetHeight || 180;

        let left = bounds.left;
        let top = bounds.bottom + 8;

        if (top + panelHeight > canvasContainer.clientHeight) {
            top = bounds.top - panelHeight - 8;
        }

        if (top < 5) {
            top = 5;
        }

        left = Math.max(
            5,
            Math.min(
                left,
                canvasContainer.clientWidth - panelWidth - 5
            )
        );

        this.container.style.left = `${left}px`;
        this.container.style.top = `${top}px`;
    }

    close(clearTarget = true) {
        if (this.container) {
            this.container.remove();
        }

        this.container = null;
        this.textarea = null;

        if (clearTarget) {
            this.target = null;
        }
    }

    destroy() {
        this.close();
    }
}
