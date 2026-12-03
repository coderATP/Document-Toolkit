
export class ColorPicker {

    constructor({
        color = "#123B78",
        showOpacity = false,
        onChange = () => {}
    } = {}) {

        this.color = color;
        this.showOpacity = showOpacity;
        this.onChange = onChange;

        this.initialColor = color;

        this.hue = 215;
        this.saturation = 85;
        this.brightness = 47;
        this.opacity = 100;

        this.element = null;
        this.trigger = null;
        this.panel = null;
        this.saturationArea = null;
        this.saturationPointer = null;
        this.hueInput = null;
        this.opacityInput = null;
        this.hexInput = null;
        this.preview = null;

        this.isOpen = false;
        this.isDraggingSaturation = false;

        this.presets = [
            "#000000",
            "#FFFFFF",
            "#808080",
            "#C0C0C0",
            "#7F1D1D",
            "#DC2626",
            "#F97316",
            "#EAB308",
            "#16A34A",
            "#059669",
            "#0891B2",
            "#0284C7",
            "#2563EB",
            "#123B78",
            "#4F46E5",
            "#9333EA",
            "#C026D3",
            "#DB2777",
            "#A16207",
            "#78716C"
        ];

        this.create();
        this.setColor(color, false);

        this.handleOutsideClick =
            this.handleOutsideClick.bind(this);

        this.handleKeyDown =
            this.handleKeyDown.bind(this);

        document.addEventListener(
            "pointerdown",
            this.handleOutsideClick
        );

        document.addEventListener(
            "keydown",
            this.handleKeyDown
        );
    }

    create() {

        this.element = document.createElement("div");
        this.element.className = "color-picker-control";

        this.createTrigger();
        this.createPanel();
    }

    createTrigger() {

        this.trigger = document.createElement("button");

        this.trigger.type = "button";
        this.trigger.className = "color-picker-trigger";
        this.trigger.title = "Choose color";

        this.trigger.setAttribute(
            "aria-label",
            "Choose color"
        );

        this.trigger.setAttribute(
            "aria-expanded",
            "false"
        );

        this.preview = document.createElement("span");
        this.preview.className = "color-picker-trigger-swatch";

        this.trigger.appendChild(this.preview);

        this.trigger.addEventListener("click", event => {

            event.stopPropagation();
            this.toggle();

        });

        this.element.appendChild(this.trigger);
    }

    createPanel() {

        this.panel = document.createElement("div");
        this.panel.className = "color-picker-panel";

        this.panel.addEventListener("pointerdown", event => {
            event.stopPropagation();
        });

        this.panel.addEventListener("click", event => {
            event.stopPropagation();
        });

        this.createPanelHeader();
        this.createPresetColors();
        this.createSaturationArea();
        this.createHueControl();

        if (this.showOpacity) {
            this.createOpacityControl();
        }

        this.createHexControl();
        this.createPanelActions();

        document.body.appendChild(this.panel);
    }

    createPanelHeader() {

        const header = document.createElement("div");
        header.className = "color-picker-header";

        const title = document.createElement("span");
        title.className = "color-picker-title";
        title.textContent = "Color";

        const closeButton = document.createElement("button");

        closeButton.type = "button";
        closeButton.className = "color-picker-close";
        closeButton.textContent = "×";

        closeButton.setAttribute(
            "aria-label",
            "Close"
        );

        closeButton.addEventListener("click", () => {
            this.close();
        });

        header.append(title, closeButton);

        this.panel.appendChild(header);
    }

    
createPresetColors() {

    const section = document.createElement("div");
    section.className = "color-picker-presets";

    this.presets.forEach(color => {

        const button = document.createElement("button");

        button.type = "button";
        button.className = "color-picker-preset";
        button.style.backgroundColor = color;
        button.title = color;

        button.setAttribute(
            "aria-label",
            color
        );

        button.addEventListener("click", () => {

            // Notify the shape manager of the new color.
            this.setColor(color, true);

        });

        section.appendChild(button);

    });

    this.panel.appendChild(section);
}
 

    createSaturationArea() {

        this.saturationArea =
            document.createElement("div");

        this.saturationArea.className =
            "color-picker-saturation";

        this.saturationPointer =
            document.createElement("span");

        this.saturationPointer.className =
            "color-picker-saturation-pointer";

        this.saturationArea.appendChild(
            this.saturationPointer
        );

        this.saturationArea.addEventListener(
            "pointerdown",
            event => {

                event.preventDefault();

                this.isDraggingSaturation = true;

                this.saturationArea.setPointerCapture(
                    event.pointerId
                );

                this.updateSaturationFromPointer(event);
            }
        );

        this.saturationArea.addEventListener(
            "pointermove",
            event => {

                if (!this.isDraggingSaturation) {
                    return;
                }

                this.updateSaturationFromPointer(event);
            }
        );

        this.saturationArea.addEventListener(
            "pointerup",
            () => {
                this.isDraggingSaturation = false;
            }
        );

        this.saturationArea.addEventListener(
            "pointercancel",
            () => {
                this.isDraggingSaturation = false;
            }
        );

        this.panel.appendChild(this.saturationArea);
    }

    updateSaturationFromPointer(event) {

        const rect =
            this.saturationArea.getBoundingClientRect();

        if (!rect.width || !rect.height) {
            return;
        }

        const x = Math.max(
            0,
            Math.min(rect.width, event.clientX - rect.left)
        );

        const y = Math.max(
            0,
            Math.min(rect.height, event.clientY - rect.top)
        );

        this.saturation =
            (x / rect.width) * 100;

        this.brightness =
            100 - (y / rect.height) * 100;

        this.updateColor();
    }

    createHueControl() {

        const group = document.createElement("div");
        group.className = "color-picker-control-group";

        const label = document.createElement("label");
        label.textContent = "Hue";

        this.hueInput = document.createElement("input");

        this.hueInput.type = "range";
        this.hueInput.min = "0";
        this.hueInput.max = "360";
        this.hueInput.value = this.hue;
        this.hueInput.className = "color-picker-hue";

        this.hueInput.addEventListener("input", () => {

            this.hue = Number(this.hueInput.value);

            this.updateColor();
        });

        group.append(label, this.hueInput);

        this.panel.appendChild(group);
    }

    createOpacityControl() {

        const group = document.createElement("div");
        group.className = "color-picker-control-group";

        const header = document.createElement("div");
        header.className = "color-picker-control-header";

        const label = document.createElement("label");
        label.textContent = "Opacity";

        this.opacityValue =
            document.createElement("span");

        this.opacityValue.className =
            "color-picker-opacity-value";

        header.append(label, this.opacityValue);

        this.opacityInput =
            document.createElement("input");

        this.opacityInput.type = "range";
        this.opacityInput.min = "0";
        this.opacityInput.max = "100";
        this.opacityInput.value = this.opacity;
        this.opacityInput.className =
            "color-picker-opacity";

        this.opacityInput.addEventListener("input", () => {

            this.opacity = Number(this.opacityInput.value);

            this.updateColor();
        });

        group.append(header, this.opacityInput);

        this.panel.appendChild(group);
    }

    
createHexControl() {

    const group = document.createElement("div");
    group.className = "color-picker-hex-group";

    const label = document.createElement("label");
    label.textContent = "HEX";

    this.hexInput = document.createElement("input");

    this.hexInput.type = "text";
    this.hexInput.className = "color-picker-hex";
    this.hexInput.maxLength = 7;
    this.hexInput.placeholder = "#123B78";
    this.hexInput.autocomplete = "off";
    this.hexInput.spellcheck = false;

    this.hexInput.addEventListener("input", () => {

        const value = this.hexInput.value.trim();

        if (!/^#?([0-9a-fA-F]{6})$/.test(value)) {
            this.hexInput.classList.add("invalid");
            return;
        }

        this.hexInput.classList.remove("invalid");

        this.setColor(
            value.startsWith("#") ? value : "#" + value,
            true
        );

    });

    this.hexInput.addEventListener("blur", () => {

        this.hexInput.value = this.getHexColor();

        this.hexInput.classList.remove("invalid");

    });

    group.append(label, this.hexInput);

    this.panel.appendChild(group);
}
 

    createPanelActions() {

        const actions = document.createElement("div");
        actions.className = "color-picker-actions";

        const discardButton = document.createElement("button");

        discardButton.type = "button";
        discardButton.className =
            "color-picker-action color-picker-discard";

        discardButton.innerHTML = `
            <svg viewBox="0 0 24 24"
                 width="16"
                 height="16"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="2"
                 stroke-linecap="round"
                 stroke-linejoin="round"
                 aria-hidden="true">
                <path d="M18 6 6 18"></path>
                <path d="m6 6 12 12"></path>
            </svg>
            <span>Discard</span>
        `;

        discardButton.addEventListener("click", () => {
            this.discard();
        });

        const applyButton = document.createElement("button");

        applyButton.type = "button";
        applyButton.className =
            "color-picker-action color-picker-apply";

        applyButton.innerHTML = `
            <svg viewBox="0 0 24 24"
                 width="16"
                 height="16"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="2"
                 stroke-linecap="round"
                 stroke-linejoin="round"
                 aria-hidden="true">
                <path d="m5 12 4 4L19 6"></path>
            </svg>
            <span>Apply</span>
        `;

        applyButton.addEventListener("click", () => {
            this.apply();
        });

        actions.append(discardButton, applyButton);

        this.panel.appendChild(actions);
    }

    updateColor() {

        const rgb = this.hsvToRgb(
            this.hue,
            this.saturation,
            this.brightness
        );

        const hex = this.rgbToHex(
            rgb.r,
            rgb.g,
            rgb.b
        );

        this.color = this.opacity < 100
            ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(this.opacity / 100).toFixed(2)})`
            : hex;

        this.updateInterface();
        this.onChange(this.color);
    }

    updateInterface() {

        const rgb = this.hsvToRgb(
            this.hue,
            this.saturation,
            this.brightness
        );

        const hex = this.rgbToHex(
            rgb.r,
            rgb.g,
            rgb.b
        );

        this.preview.style.backgroundColor = this.color;

        this.saturationArea.style.backgroundColor =
            `hsl(${this.hue}, 100%, 50%)`;

        this.saturationPointer.style.left =
            this.saturation + "%";

        this.saturationPointer.style.top =
            (100 - this.brightness) + "%";

        this.hueInput.value = this.hue;

        if (this.opacityInput) {

            this.opacityInput.value = this.opacity;

            this.opacityValue.textContent =
                this.opacity + "%";
        }

        if (
            this.hexInput &&
            !this.hexInput.classList.contains("invalid")
        ) {
            this.hexInput.value = hex;
        }
    }

    setColor(color, notify = false) {

        if (typeof color !== "string") {
            return;
        }

        const parsed = this.parseColor(color);

        if (!parsed) {
            return;
        }

        const hsv = this.rgbToHsv(
            parsed.r,
            parsed.g,
            parsed.b
        );

        this.hue = hsv.h;
        this.saturation = hsv.s;
        this.brightness = hsv.v;
        this.opacity = parsed.a * 100;

        this.color = this.opacity < 100
            ? `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${parsed.a.toFixed(2)})`
            : this.rgbToHex(parsed.r, parsed.g, parsed.b);

        this.updateInterface();

        if (notify) {
            this.onChange(this.color);
        }
    }

    getColor() {
        return this.color;
    }

    getHexColor() {

        const rgb = this.hsvToRgb(
            this.hue,
            this.saturation,
            this.brightness
        );

        return this.rgbToHex(rgb.r, rgb.g, rgb.b);
    }

    parseColor(color) {

        const value = color.trim();

        const hexMatch = value.match(
            /^#?([0-9a-fA-F]{6})$/
        );

        if (hexMatch) {

            const hex = hexMatch[1];

            return {
                r: parseInt(hex.slice(0, 2), 16),
                g: parseInt(hex.slice(2, 4), 16),
                b: parseInt(hex.slice(4, 6), 16),
                a: 1
            };
        }

        const shortHexMatch = value.match(
            /^#?([0-9a-fA-F]{3})$/
        );

        if (shortHexMatch) {

            const hex = shortHexMatch[1];

            return {
                r: parseInt(hex[0] + hex[0], 16),
                g: parseInt(hex[1] + hex[1], 16),
                b: parseInt(hex[2] + hex[2], 16),
                a: 1
            };
        }

        const rgbMatch = value.match(
            /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i
        );

        if (rgbMatch) {

            return {
                r: Math.min(255, Number(rgbMatch[1])),
                g: Math.min(255, Number(rgbMatch[2])),
                b: Math.min(255, Number(rgbMatch[3])),
                a: rgbMatch[4] === undefined
                    ? 1
                    : Math.max(0, Math.min(1, Number(rgbMatch[4])))
            };
        }

        return null;
    }

    hsvToRgb(h, s, v) {

        s /= 100;
        v /= 100;

        const c = v * s;

        const x = c * (
            1 - Math.abs((h / 60) % 2 - 1)
        );

        const m = v - c;

        let r = 0;
        let g = 0;
        let b = 0;

        if (h < 60) {
            r = c;
            g = x;
        } else if (h < 120) {
            r = x;
            g = c;
        } else if (h < 180) {
            g = c;
            b = x;
        } else if (h < 240) {
            g = x;
            b = c;
        } else if (h < 300) {
            r = x;
            b = c;
        } else {
            r = c;
            b = x;
        }

        return {
            r: Math.round((r + m) * 255),
            g: Math.round((g + m) * 255),
            b: Math.round((b + m) * 255)
        };
    }

    rgbToHsv(r, g, b) {

        r /= 255;
        g /= 255;
        b /= 255;

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const delta = max - min;

        let h = 0;

        if (delta !== 0) {

            if (max === r) {
                h = 60 * (((g - b) / delta) % 6);
            } else if (max === g) {
                h = 60 * ((b - r) / delta + 2);
            } else {
                h = 60 * ((r - g) / delta + 4);
            }
        }

        if (h < 0) {
            h += 360;
        }

        return {
            h,
            s: max === 0 ? 0 : (delta / max) * 100,
            v: max * 100
        };
    }

    rgbToHex(r, g, b) {

        return "#" + [r, g, b]
            .map(value => value.toString(16).padStart(2, "0"))
            .join("")
            .toUpperCase();
    }

    open() {

        if (this.isOpen) {
            return;
        }

        this.initialColor = this.color;

        this.panel.classList.add("open");

        // Make the panel measurable before positioning it.
        this.panel.style.visibility = "hidden";

        const rect = this.trigger.getBoundingClientRect();
        const panelRect = this.panel.getBoundingClientRect();

        const margin = 12;
        const spacing = 8;

        const panelWidth = panelRect.width;
        const panelHeight = panelRect.height;

        let left = rect.left + (rect.width / 2) -
            (panelWidth / 2);

        left = Math.max(
            margin,
            Math.min(
                left,
                window.innerWidth - panelWidth - margin
            )
        );

        let top = rect.bottom + spacing;

        if (
            top + panelHeight >
            window.innerHeight - margin
        ) {
            top = rect.top - panelHeight - spacing;
        }

        top = Math.max(
            margin,
            Math.min(
                top,
                window.innerHeight - panelHeight - margin
            )
        );

        this.panel.style.left = left + "px";
        this.panel.style.top = top + "px";
        this.panel.style.visibility = "";

        this.trigger.classList.add("active");

        this.trigger.setAttribute(
            "aria-expanded",
            "true"
        );

        this.isOpen = true;
    }

    close() {

        if (!this.isOpen) {
            return;
        }

        this.panel.classList.remove("open");
        this.trigger.classList.remove("active");

        this.trigger.setAttribute(
            "aria-expanded",
            "false"
        );

        this.isOpen = false;
    }

    apply() {

        if (!this.isOpen) {
            return;
        }

        this.initialColor = this.color;

        this.close();
    }

    discard() {

        if (!this.isOpen) {
            return;
        }

        this.setColor(this.initialColor, false);

        // Restore the actual annotation or shape as well.
        this.onChange(this.color);

        this.close();
    }

    toggle() {

        if (this.isOpen) {
            this.close();
        } else {
            this.open();
        }
    }

    handleOutsideClick(event) {

        if (!this.isOpen) {
            return;
        }

        const clickedTrigger =
            this.trigger.contains(event.target);

        const clickedPanel =
            this.panel.contains(event.target);

        if (!clickedTrigger && !clickedPanel) {
            this.close();
        }
    }

    handleKeyDown(event) {

        if (event.key === "Escape" && this.isOpen) {
            this.close();
            this.trigger.focus();
        }
    }

    destroy() {

        document.removeEventListener(
            "pointerdown",
            this.handleOutsideClick
        );

        document.removeEventListener(
            "keydown",
            this.handleKeyDown
        );

        this.panel?.remove();
        this.element?.remove();

        this.element = null;
        this.trigger = null;
        this.panel = null;
        this.saturationArea = null;
        this.saturationPointer = null;
        this.hueInput = null;
        this.opacityInput = null;
        this.hexInput = null;
        this.preview = null;
    }
}
