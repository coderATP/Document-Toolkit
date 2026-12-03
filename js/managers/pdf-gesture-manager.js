
import { PDF_CONFIG } from "../config.js";

export class PdfGestureManager {

    constructor(app) {
        this.app = app;

        this.stage =
            app.ui.elements.documentStage;

        this.canvasContainer =
            app.ui.elements.canvasContainer;

        this.surface = null;

        this.isPinching = false;

        this.startDistance = 0;
        this.startZoom = 1;

        // Normalized page coordinates (0–1).
        this.startPageX = 0;
        this.startPageY = 0;

        this.startWidth = 0;
        this.startHeight = 0;

        this.focalPoint = null;

        this.previewZoom = 1;

        this.animationFrame = null;

        this.resizeObserver = null;

        this.createSurface();
        this.bindEvents();
        this.observeDimensions();
    }

    /* =====================================================
       ZOOM SURFACE
    ===================================================== */

    createSurface() {
        const existingSurface =
            this.canvasContainer.parentElement;

        if (
            existingSurface &&
            existingSurface.classList.contains(
                "pdf-zoom-surface"
            )
        ) {
            this.surface = existingSurface;
            return;
        }

        this.surface =
            document.createElement("div");

        this.surface.className =
            "pdf-zoom-surface";

        this.surface.style.position = "relative";
        this.surface.style.display = "block";
        this.surface.style.flex = "0 0 auto";
        this.surface.style.width = "max-content";
        this.surface.style.height = "max-content";
        this.surface.style.margin = "0 auto";

        this.canvasContainer.parentNode.insertBefore(
            this.surface,
            this.canvasContainer
        );

        this.surface.appendChild(
            this.canvasContainer
        );
    }

    /* =====================================================
       EVENTS
    ===================================================== */

    bindEvents() {
        this.stage.style.touchAction =
            "pan-x pan-y";

        this.handleTouchStart = event => {
            if (
                event.touches.length !== 2 ||
                !this.app.document.hasDocument
            ) {
                return;
            }

            this.beginPinch(event.touches);
        };

        this.handleTouchMove = event => {
            if (
                !this.isPinching ||
                event.touches.length !== 2
            ) {
                return;
            }

            event.preventDefault();

            this.updatePinch(event.touches);
        };

        this.handleTouchEnd = event => {
            if (
                this.isPinching &&
                event.touches.length < 2
            ) {
                this.endPinch();
            }
        };

        this.handleTouchCancel = () => {
            if (this.isPinching) {
                this.endPinch();
            }
        };

        this.stage.addEventListener(
            "touchstart",
            this.handleTouchStart,
            {
                passive: true,
                capture: true
            }
        );

        this.stage.addEventListener(
            "touchmove",
            this.handleTouchMove,
            {
                passive: false
            }
        );

        this.stage.addEventListener(
            "touchend",
            this.handleTouchEnd
        );

        this.stage.addEventListener(
            "touchcancel",
            this.handleTouchCancel
        );
    }

    /* =====================================================
       DIMENSION OBSERVATION
    ===================================================== */

    observeDimensions() {
        if (typeof ResizeObserver === "undefined") {
            this.handleWindowResize = () => {
                this.scheduleScrollbarUpdate();
            };

            window.addEventListener(
                "resize",
                this.handleWindowResize
            );

            return;
        }

        this.resizeObserver =
            new ResizeObserver(() => {
                this.scheduleScrollbarUpdate();
            });

        this.resizeObserver.observe(this.stage);
        this.resizeObserver.observe(this.surface);
    }

    scheduleScrollbarUpdate() {
        if (this.app.scrollbars) {
            this.app.scrollbars.scheduleUpdate();
        }
    }

    /* =====================================================
       TOUCH GEOMETRY
    ===================================================== */

    getDistance(touches) {
        const dx =
            touches[0].clientX -
            touches[1].clientX;

        const dy =
            touches[0].clientY -
            touches[1].clientY;

        return Math.sqrt(
            dx * dx + dy * dy
        );
    }

    getCenter(touches) {
        return {
            x: (
                touches[0].clientX +
                touches[1].clientX
            ) / 2,

            y: (
                touches[0].clientY +
                touches[1].clientY
            ) / 2
        };
    }

    /* =====================================================
       BEGIN PINCH
    ===================================================== */

    beginPinch(touches) {
        if (this.isPinching) {
            return;
        }

        const canvas =
            this.app.ui.elements.pdfCanvas;

        const rect =
            canvas.getBoundingClientRect();

        if (
            rect.width <= 0 ||
            rect.height <= 0
        ) {
            return;
        }

        this.isPinching = true;

        this.app.selection.clear();

        this.startDistance =
            this.getDistance(touches);

        this.startZoom =
            this.app.document.zoom;

        this.previewZoom =
            this.startZoom;

        this.focalPoint =
            this.getCenter(touches);

        /*
         * Store the pinch centre as a percentage
         * of the original page dimensions.
         *
         * This remains valid after the page
         * is rendered at a different zoom.
         */

        this.startPageX =
            (this.focalPoint.x - rect.left) /
            rect.width;

        this.startPageY =
            (this.focalPoint.y - rect.top) /
            rect.height;

        this.startWidth =
            this.canvasContainer.offsetWidth;

        this.startHeight =
            this.canvasContainer.offsetHeight;

        this.canvasContainer.style.margin = "0";

        this.canvasContainer.style.transformOrigin =
            "top left";

        this.canvasContainer.style.willChange =
            "transform";

        this.surface.style.willChange =
            "width, height";
    }

    /* =====================================================
       UPDATE PINCH
    ===================================================== */

    updatePinch(touches) {
        if (
            !this.isPinching ||
            this.startDistance <= 0
        ) {
            return;
        }

        const distance =
            this.getDistance(touches);

        const ratio =
            distance / this.startDistance;

        const requestedZoom =
            this.startZoom * ratio;

        const newZoom = Math.min(
            PDF_CONFIG.maximumZoom,
            Math.max(
                PDF_CONFIG.minimumZoom,
                requestedZoom
            )
        );

        this.focalPoint =
            this.getCenter(touches);

        this.previewZoom = newZoom;

        this.app.document.zoom = newZoom;

        this.app.ui.updateZoomLabel();

        this.schedulePreview();
    }

    /* =====================================================
       FRAME-THROTTLED PREVIEW
    ===================================================== */

    schedulePreview() {
        if (this.animationFrame !== null) {
            return;
        }

        this.animationFrame =
            requestAnimationFrame(() => {
                this.animationFrame = null;

                if (!this.isPinching) {
                    return;
                }

                this.renderPreview();
            });
    }

    renderPreview() {
        const ratio =
            this.previewZoom / this.startZoom;

        /*
         * Transform the complete page surface.
         * Canvas, selectable text and annotations
         * remain aligned.
         */

        this.canvasContainer.style.transform =
            "scale(" + ratio + ")";

        this.surface.style.width =
            this.startWidth * ratio + "px";

        this.surface.style.height =
            this.startHeight * ratio + "px";

        this.keepFocalPoint();

        this.scheduleScrollbarUpdate();
    }

    /* =====================================================
       KEEP PINCH CENTRE STABLE
    ===================================================== */

    keepFocalPoint() {
        if (!this.focalPoint) {
            return;
        }

        const canvas =
            this.app.ui.elements.pdfCanvas;

        const rect =
            canvas.getBoundingClientRect();

        /*
         * Find the same normalized position
         * on the transformed page.
         */

        const targetX =
            rect.left +
            this.startPageX * rect.width;

        const targetY =
            rect.top +
            this.startPageY * rect.height;

        this.stage.scrollLeft +=
            targetX - this.focalPoint.x;

        this.stage.scrollTop +=
            targetY - this.focalPoint.y;
    }

    /* =====================================================
       END PINCH
    ===================================================== */

    async endPinch() {
        if (!this.isPinching) {
            return;
        }

        this.isPinching = false;

        /*
         * Finish any queued preview before
         * removing the transform.
         */

        if (this.animationFrame !== null) {
            cancelAnimationFrame(
                this.animationFrame
            );

            this.animationFrame = null;
        }

        const anchor = {
            pageX: this.startPageX,
            pageY: this.startPageY,
            focalPoint: this.focalPoint
                ? { ...this.focalPoint }
                : null
        };

        this.resetPreview();

        try {
            /*
             * Render the actual PDF at its final zoom.
             */

            await this.app.renderer.renderCurrentPage();

            /*
             * Synchronize the new page dimensions.
             */

            this.syncSurfaceSize();

            /*
             * Allow the browser to finish applying
             * the new layout before restoring the anchor.
             */

            await new Promise(resolve => {
                requestAnimationFrame(resolve);
            });

            this.applyFinalAnchor(anchor);

        } catch (error) {
            console.error(
                "Final pinch rendering error:",
                error
            );

        } finally {
            this.clearGestureState();
            this.scheduleScrollbarUpdate();
        }
    }

    /* =====================================================
       RESET VISUAL PREVIEW
    ===================================================== */

    resetPreview() {
        if (this.animationFrame !== null) {
            cancelAnimationFrame(
                this.animationFrame
            );

            this.animationFrame = null;
        }

        this.canvasContainer.style.transform = "";
        this.canvasContainer.style.transformOrigin = "";
        this.canvasContainer.style.willChange = "";
        this.canvasContainer.style.margin = "";

        this.surface.style.willChange = "";
        this.surface.style.width = "fit-content";
        this.surface.style.height = "fit-content";
    }

    /* =====================================================
       SYNCHRONIZE FINAL SURFACE DIMENSIONS
    ===================================================== */

    syncSurfaceSize() {
        if (!this.surface || this.isPinching) {
            return;
        }

        const width =
            this.app.ui.elements.pdfCanvas.offsetWidth;

        const height =
            this.app.ui.elements.pdfCanvas.offsetHeight;

        this.canvasContainer.style.width =
            width + "px";

        this.canvasContainer.style.height =
            height + "px";

        this.surface.style.width =
            width + "px";

        this.surface.style.height =
            height + "px";

        this.scheduleScrollbarUpdate();
    }

    /* =====================================================
       FINAL FOCAL ANCHOR
    ===================================================== */

    applyFinalAnchor(anchor) {
        if (!anchor || !anchor.focalPoint) {
            return;
        }

        const canvas =
            this.app.ui.elements.pdfCanvas;

        const rect =
            canvas.getBoundingClientRect();

        if (
            rect.width <= 0 ||
            rect.height <= 0
        ) {
            return;
        }

        /*
         * The saved coordinates are normalized
         * percentages, so they work with the
         * newly rendered page dimensions.
         */

        const targetX =
            rect.left +
            anchor.pageX * rect.width;

        const targetY =
            rect.top +
            anchor.pageY * rect.height;

        this.stage.scrollLeft +=
            targetX - anchor.focalPoint.x;

        this.stage.scrollTop +=
            targetY - anchor.focalPoint.y;
    }

    /* =====================================================
       CLEAR GESTURE STATE
    ===================================================== */

    clearGestureState() {
        this.startDistance = 0;
        this.startZoom = 1;

        this.startPageX = 0;
        this.startPageY = 0;

        this.startWidth = 0;
        this.startHeight = 0;

        this.focalPoint = null;
        this.previewZoom = 1;
    }

    /* =====================================================
       RESET
    ===================================================== */

    reset() {
        this.isPinching = false;

        this.resetPreview();

        this.clearGestureState();

        if (this.surface) {
            this.surface.style.width = "fit-content";
            this.surface.style.height = "fit-content";
        }

        this.scheduleScrollbarUpdate();
    }

    /* =====================================================
       DESTROY
    ===================================================== */

    destroy() {
        this.reset();

        this.stage.removeEventListener(
            "touchstart",
            this.handleTouchStart,
            true
        );

        this.stage.removeEventListener(
            "touchmove",
            this.handleTouchMove
        );

        this.stage.removeEventListener(
            "touchend",
            this.handleTouchEnd
        );

        this.stage.removeEventListener(
            "touchcancel",
            this.handleTouchCancel
        );

        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }

        if (this.handleWindowResize) {
            window.removeEventListener(
                "resize",
                this.handleWindowResize
            );

            this.handleWindowResize = null;
        }
    }
}
