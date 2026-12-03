
import { PDF_CONFIG } from "./config.js";


/* =========================================================
   PDF DOCUMENT MANAGER
========================================================= */

export class PdfDocumentManager {

    constructor(app) {
        this.app = app;

        this.currentViewport = null;
        this.pdfDocument = null;

        this.originalBytes = null;
        this.workingBytes = null;

        this.fileName = "";

        this.totalPages = 0;
        this.currentPage = 1;

        this.zoom = 1;

        this.renderTask = null;
        this.renderSequence = 0;
    }

    /* =====================================================
       OPEN FILE
    ===================================================== */

    async openFile(file) {
        if (!file) {
            return;
        }

        const isPdf =
            file.type === "application/pdf" ||
            file.name.toLowerCase().endsWith(".pdf");

        if (!isPdf) {
            throw new Error("Please select a PDF file.");
        }

        this.app.ui.showLoading("Opening PDF...");

        try {
            const bytes = await file.arrayBuffer();

            this.app.annotations.clear();

            await this.loadBytes(
                bytes,
                file.name
            );

        } finally {
            this.app.ui.hideLoading();
        }
    }

    /* =====================================================
       LOAD PDF BYTES
    ===================================================== */

    async loadBytes(bytes, fileName) {
        this.app.thumbnails.cancelBuild();

        this.cancelCurrentRender();

        if (this.pdfDocument) {
            await this.pdfDocument.destroy();

            this.pdfDocument = null;
        }

        const workingCopy =
            new Uint8Array(bytes);

        const renderingCopy =
            workingCopy.slice();

        const loadingTask = pdfjsLib.getDocument({
            data: renderingCopy
        });

        const loadedDocument =
            await loadingTask.promise;

        this.pdfDocument = loadedDocument;

        this.originalBytes =
            workingCopy.slice();

        this.workingBytes =
            workingCopy.slice();

        this.fileName =
            fileName || "document.pdf";

        this.totalPages =
            loadedDocument.numPages;

        this.currentPage = 1;

        this.zoom = 1;

        this.currentViewport = null;

        this.app.ui.showDocument();
        this.app.ui.updateDocumentInformation();

        await this.app.renderer.renderCurrentPage();

        this.app.ui.updateControls();

        this.app.ui.hideLoading();

        this.app.ui.setStatus("PDF opened");

        this.app.thumbnails.build().catch(error => {
            console.error(
                "Background thumbnail generation failed:",
                error
            );
        });
    }

    /* =====================================================
       RELOAD WORKING DOCUMENT
    ===================================================== */

    async reloadWorkingDocument(bytes) {
        const fileName = this.fileName;

        await this.loadBytes(
            bytes,
            fileName
        );
    }

    /* =====================================================
       PAGE NAVIGATION
    ===================================================== */

    async goToPage(pageNumber) {
        if (
            !this.pdfDocument ||
            pageNumber < 1 ||
            pageNumber > this.totalPages
        ) {
            return;
        }

        this.currentPage = pageNumber;

        this.app.ui.updatePageInformation();
        this.app.ui.updateControls();

        this.app.thumbnails.updateActivePage();

        await this.app.renderer.renderCurrentPage();
    }

    /* =====================================================
       CHANGE ZOOM
    ===================================================== */

    async changeZoom(amount) {
        if (!this.pdfDocument) {
            return;
        }

        await this.app.zoom.setZoom(
            this.zoom + amount
        );
    }

    /* =====================================================
       FIT TO WIDTH
    ===================================================== */

    async fitToWidth() {
        if (!this.pdfDocument) {
            return;
        }

        const page = await this.pdfDocument.getPage(
            this.currentPage
        );

        const stage =
            this.app.ui.elements.documentStage;

        if (!stage) {
            return;
        }

        const baseViewport = page.getViewport({
            scale: 1
        });

        const stageStyles =
            window.getComputedStyle(stage);

        const paddingLeft =
            parseFloat(stageStyles.paddingLeft) || 0;

        const paddingRight =
            parseFloat(stageStyles.paddingRight) || 0;

        const paddingTop =
            parseFloat(stageStyles.paddingTop) || 0;

        const paddingBottom =
            parseFloat(stageStyles.paddingBottom) || 0;

        const availableWidth =
            stage.clientWidth -
            paddingLeft -
            paddingRight;

        const availableHeight =
            stage.clientHeight -
            paddingTop -
            paddingBottom;

        if (
            availableWidth <= 0 ||
            availableHeight <= 0
        ) {
            return;
        }

        const widthScale =
            availableWidth /
            (
                baseViewport.width *
                PDF_CONFIG.renderScale
            );

        const fitZoom = Math.max(
            PDF_CONFIG.minimumZoom,
            Math.min(
                PDF_CONFIG.maximumZoom,
                widthScale
            )
        );

        await this.app.zoom.setZoom(fitZoom);

        stage.scrollLeft = 0;
        stage.scrollTop = 0;
    }

    /* =====================================================
       CANCEL CURRENT RENDER
    ===================================================== */

    cancelCurrentRender() {
        this.renderSequence++;

        if (this.renderTask) {
            try {
                this.renderTask.cancel();

            } catch (error) {
                // The render may already have completed.
            }

            this.renderTask = null;
        }
    }

    /* =====================================================
       DOCUMENT STATUS
    ===================================================== */

    get hasDocument() {
        return Boolean(this.pdfDocument);
    }
}


/* =========================================================
   PDF RENDERER
========================================================= */

export class PdfRenderer {

    constructor(app) {
        this.app = app;

        this.currentViewport = null;

        /*
         * These limits control the actual canvas
         * backing-buffer allocation.
         *
         * They do not change the displayed PDF size.
         */
        this.mobileMaxCanvasPixels = 8000000;
        this.desktopMaxCanvasPixels = 16000000;

        this.mobileMaxCanvasDimension = 8192;
        this.desktopMaxCanvasDimension = 12000;
    }

    /* =====================================================
       CALCULATE CANVAS OUTPUT SCALE
    ===================================================== */

    getOutputScale(viewport) {
        const devicePixelRatio =
            window.devicePixelRatio || 1;

        const isMobile =
            window.matchMedia("(max-width: 760px)").matches;

        const maxPixels = isMobile
            ? this.mobileMaxCanvasPixels
            : this.desktopMaxCanvasPixels;

        const maxDimension = isMobile
            ? this.mobileMaxCanvasDimension
            : this.desktopMaxCanvasDimension;

        const viewportWidth = viewport.width;
        const viewportHeight = viewport.height;

        if (
            viewportWidth <= 0 ||
            viewportHeight <= 0
        ) {
            return 1;
        }

        /*
         * Maximum scale allowed by the total
         * canvas pixel budget.
         */
        const pixelScale = Math.sqrt(
            maxPixels /
            (viewportWidth * viewportHeight)
        );

        /*
         * Maximum scale allowed by either
         * canvas dimension.
         */
        const widthScale =
            maxDimension / viewportWidth;

        const heightScale =
            maxDimension / viewportHeight;

        const dimensionScale = Math.min(
            widthScale,
            heightScale
        );

        /*
         * Use the highest available resolution
         * without exceeding the memory limits.
         *
         * Do not force a minimum of 1 because
         * that would defeat the pixel budget.
         */
        return Math.min(
            devicePixelRatio,
            pixelScale,
            dimensionScale
        );
    }

    /* =====================================================
       RENDER CURRENT PAGE
    ===================================================== */

    async renderCurrentPage() {
        const manager = this.app.document;

        if (!manager.pdfDocument) {
            return;
        }

        manager.cancelCurrentRender();

        this.app.selection.clear();
        this.app.textLayer.clear();

        const sequence =
            manager.renderSequence;

        const pageNumber =
            manager.currentPage;

        let renderTask = null;

        try {
            const page =
                await manager.pdfDocument.getPage(pageNumber);

            if (
                sequence !== manager.renderSequence
            ) {
                return;
            }

            const viewport = page.getViewport({
                scale:
                    PDF_CONFIG.renderScale *
                    manager.zoom
            });

            if (
                !Number.isFinite(viewport.width) ||
                !Number.isFinite(viewport.height) ||
                viewport.width <= 0 ||
                viewport.height <= 0
            ) {
                throw new Error(
                    "Invalid PDF viewport dimensions."
                );
            }

            const canvas =
                this.app.ui.elements.pdfCanvas;

            const context =
                canvas.getContext("2d");

            const outputScale =
                this.getOutputScale(viewport);

            /*
             * Calculate the actual backing-buffer
             * dimensions.
             */
            const pixelWidth = Math.max(
                1,
                Math.ceil(viewport.width * outputScale)
            );

            const pixelHeight = Math.max(
                1,
                Math.ceil(viewport.height * outputScale)
            );

            /*
             * Set backing-buffer dimensions.
             *
             * These may be smaller than the CSS
             * dimensions at extreme zoom levels.
             */
            canvas.width = pixelWidth;
            canvas.height = pixelHeight;

            /*
             * Preserve the full displayed PDF size.
             */
            canvas.style.width =
                viewport.width + "px";

            canvas.style.height =
                viewport.height + "px";

            /*
             * Render using the calculated output scale.
             */
            renderTask = page.render({
                canvasContext: context,
                viewport: viewport,
                transform: [
                    outputScale,
                    0,
                    0,
                    outputScale,
                    0,
                    0
                ]
            });

            manager.renderTask = renderTask;

            await renderTask.promise;

            if (
                sequence !== manager.renderSequence
            ) {
                return;
            }

            manager.renderTask = null;

            this.currentViewport = viewport;
            manager.currentViewport = viewport;

            /*
             * Render selectable PDF text.
             */
            await this.app.textLayer.render(
                page,
                viewport
            );

            if (
                sequence !== manager.renderSequence
            ) {
                return;
            }

            /*
             * Synchronize text selection.
             */
            this.app.selection.sync(viewport);

            /*
             * Synchronize annotations.
             */
            this.app.annotations.syncLayer(
                pageNumber,
                viewport
            );
            if (this.app.existingTextEditor?.isActive) {
    await this.app.existingTextEditor.renderPage(
        pageNumber,
        viewport
    );
}
            /*
             * Synchronize the zoom surface.
             */
            if (this.app.gesture) {
                this.app.gesture.syncSurfaceSize();
            }

        } catch (error) {
            if (
                error &&
                error.name === "RenderingCancelledException"
            ) {
                return;
            }

            if (
                sequence !== manager.renderSequence
            ) {
                return;
            }

            console.error(
                "PDF rendering error:",
                error
            );

            this.app.ui.showError(
                "The page could not be rendered."
            );

        } finally {
            /*
             * Only clear the task if it is still
             * the task belonging to this render.
             */
            if (manager.renderTask === renderTask) {
                manager.renderTask = null;
            }
        }
    }

    /* =====================================================
       RENDER THUMBNAIL
    ===================================================== */

    async renderThumbnail(pageNumber, canvas) {
        const document =
            this.app.document;

        if (!document.pdfDocument) {
            return;
        }

        const pdfDocument =
            document.pdfDocument;

        const page =
            await pdfDocument.getPage(pageNumber);

        /*
         * The document may have changed while
         * getPage() was resolving.
         */
        if (
            document.pdfDocument !== pdfDocument
        ) {
            return;
        }

        const viewport = page.getViewport({
            scale: PDF_CONFIG.thumbnailScale
        });

        const context =
            canvas.getContext("2d");

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        await page.render({
            canvasContext: context,
            viewport: viewport
        }).promise;
    }
}


/* =========================================================
   THUMBNAIL MANAGER
========================================================= */

export class ThumbnailManager {

    constructor(app) {
        this.app = app;

        this.buildSequence = 0;
    }

    /* =====================================================
       CANCEL BUILD
    ===================================================== */

    cancelBuild() {
        this.buildSequence++;
    }

    /* =====================================================
       YIELD TO THE BROWSER
    ===================================================== */

    async yieldToBrowser() {
        await new Promise(resolve => {
            setTimeout(resolve, 0);
        });
    }

    /* =====================================================
       BUILD THUMBNAILS
    ===================================================== */

    async build() {
        const container =
            this.app.ui.elements.thumbnailList;

        const document =
            this.app.document;

        const pdfDocument =
            document.pdfDocument;

        if (!pdfDocument) {
            return;
        }

        const sequence =
            ++this.buildSequence;

        const totalPages =
            pdfDocument.numPages;

        container.innerHTML = "";

        for (
            let pageNumber = 1;
            pageNumber <= totalPages;
            pageNumber++
        ) {
            if (
                sequence !== this.buildSequence ||
                document.pdfDocument !== pdfDocument
            ) {
                return;
            }

            /*
             * Allow other browser work to run
             * between thumbnail renders.
             */
            await this.yieldToBrowser();

            if (
                sequence !== this.buildSequence ||
                document.pdfDocument !== pdfDocument
            ) {
                return;
            }

            const item =
                this.createThumbnailElement(pageNumber);

            container.appendChild(item);

            const canvas =
                item.querySelector("canvas");

            try {
                await this.app.renderer.renderThumbnail(
                    pageNumber,
                    canvas
                );

            } catch (error) {
                if (
                    sequence !== this.buildSequence ||
                    document.pdfDocument !== pdfDocument
                ) {
                    return;
                }

                console.error(
                    "Thumbnail error:",
                    pageNumber,
                    error
                );
            }

            if (
                sequence !== this.buildSequence ||
                document.pdfDocument !== pdfDocument
            ) {
                return;
            }

            this.updateActivePage();
        }
    }

    /* =====================================================
       CREATE THUMBNAIL ELEMENT
    ===================================================== */

    createThumbnailElement(pageNumber) {
        const item =
            document.createElement("div");

        item.className = "thumbnail-item";
        item.dataset.page = pageNumber;

        const wrapper =
            document.createElement("div");

        wrapper.className =
            "thumbnail-canvas-wrapper";

        const canvas =
            document.createElement("canvas");

        canvas.className =
            "thumbnail-canvas";

        wrapper.appendChild(canvas);

        const number =
            document.createElement("div");

        number.className =
            "thumbnail-number";

        number.textContent =
            "Page " + pageNumber;

        item.appendChild(wrapper);
        item.appendChild(number);

        item.addEventListener(
            "click",
            () => {
                this.app.document.goToPage(pageNumber);
            }
        );

        return item;
    }

    /* =====================================================
       UPDATE ACTIVE PAGE
    ===================================================== */

    updateActivePage() {
        const container =
            this.app.ui.elements.thumbnailList;

        const items =
            container.querySelectorAll(
                ".thumbnail-item"
            );

        const currentPage =
            this.app.document.currentPage;

        items.forEach(item => {
            const pageNumber =
                Number(item.dataset.page);

            item.classList.toggle(
                "active",
                pageNumber === currentPage
            );
        });

        const activeItem =
            container.querySelector(
                ".thumbnail-item.active"
            );

        if (activeItem) {
            activeItem.scrollIntoView({
                block: "nearest",
                behavior: "smooth"
            });
        }
    }
}
