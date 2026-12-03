
export class PdfTextExtractionManager {

    constructor(app) {
        this.app = app;

        this.pdfDocument = null;
        this.pages = new Map();
    }

    /* =====================================================
       DOCUMENT VALIDATION
    ===================================================== */

    getDocument() {
        const pdfDocument =
            this.app.document.pdfDocument;

        if (!pdfDocument) {
            throw new Error(
                "Open a PDF before extracting text."
            );
        }

        if (this.pdfDocument !== pdfDocument) {
            this.clear();
            this.pdfDocument = pdfDocument;
        }

        return pdfDocument;
    }

    /* =====================================================
       EXTRACT ONE PAGE
    ===================================================== */

    async extractPage(pageNumber) {
        const pdfDocument = this.getDocument();

        if (
            !Number.isInteger(pageNumber) ||
            pageNumber < 1 ||
            pageNumber > pdfDocument.numPages
        ) {
            throw new Error(
                "Invalid PDF page number."
            );
        }

        if (this.pages.has(pageNumber)) {
            return this.pages.get(pageNumber);
        }

        const page =
            await pdfDocument.getPage(pageNumber);

        const viewport =
            page.getViewport({ scale: 1 });

        const textContent =
            await page.getTextContent();

        const styles =
            textContent.styles || {};

        const items = [];

        for (
            let index = 0;
            index < textContent.items.length;
            index++
        ) {
            const item = textContent.items[index];

            if (
                typeof item.str !== "string" ||
                !item.str.trim()
            ) {
                continue;
            }

            const geometry =
                this.getItemGeometry(
                    item,
                    viewport,
                    styles[item.fontName] || {}
                );

            items.push({
                index,

                text: item.str,

                fontName: item.fontName || "",

                fontFamily:
                    geometry.fontFamily,

                fontSize:
                    geometry.fontSize,

                fontWeight:
                    geometry.fontWeight,

                fontStyle:
                    geometry.fontStyle,

                direction:
                    item.dir || "ltr",

                angle:
                    geometry.angle,

                // Viewport coordinates.
                x: geometry.viewportBounds.x,
                y: geometry.viewportBounds.y,

                width: geometry.viewportBounds.width,
                height: geometry.viewportBounds.height,

                viewportBounds:
                    geometry.viewportBounds,

                // Original PDF coordinates.
                pdfBounds:
                    geometry.pdfBounds,

                // Four corners in both coordinate systems.
                viewportQuad:
                    geometry.viewportQuad,

                pdfQuad:
                    geometry.pdfQuad,

                baselineX:
                    geometry.baselineX,

                baselineY:
                    geometry.baselineY,

                ascent:
                    geometry.ascent,

                descent:
                    geometry.descent,

                transform:
                    Array.from(item.transform),

                hasEOL:
                    Boolean(item.hasEOL)
            });
        }

        const lines =
            this.groupIntoLines(items);

        const blocks =
            this.groupIntoBlocks(lines);

        const statistics =
            this.calculateStatistics(
                items,
                lines,
                blocks
            );

        const result = {
            pageNumber,

            width: viewport.width,
            height: viewport.height,

            rotation: page.rotate || 0,

            items,
            lines,
            blocks,

            statistics
        };

        if (
            this.app.document.pdfDocument === pdfDocument
        ) {
            this.pages.set(pageNumber, result);
        }

        return result;
    }

    /* =====================================================
       ITEM GEOMETRY
    ===================================================== */

    getItemGeometry(item, viewport, style) {
        const transform =
            pdfjsLib.Util.transform(
                viewport.transform,
                item.transform
            );

        const fontSize = Math.hypot(
            transform[2],
            transform[3]
        );

        const fontWidth = Math.hypot(
            transform[0],
            transform[1]
        );

        /*
         * Horizontal text direction.
         */

        let horizontalX = 1;
        let horizontalY = 0;

        if (fontWidth > 0) {
            horizontalX =
                transform[0] / fontWidth;

            horizontalY =
                transform[1] / fontWidth;
        }

        /*
         * Vertical font direction.
         */

        let verticalX = 0;
        let verticalY = -1;

        if (fontSize > 0) {
            verticalX =
                transform[2] / fontSize;

            verticalY =
                transform[3] / fontSize;
        }

        /*
         * PDF.js font metrics.
         */

        const ascent =
            typeof style.ascent === "number"
                ? style.ascent
                : 0.8;

        const descent =
            typeof style.descent === "number"
                ? style.descent
                : -0.2;

        const width =
            Math.abs(item.width || 0);

        const baselineX = transform[4];
        const baselineY = transform[5];

        /*
         * Calculate all four text corners.
         */

        const startTop = {
            x: baselineX +
                verticalX * fontSize * ascent,

            y: baselineY +
                verticalY * fontSize * ascent
        };

        const endTop = {
            x: startTop.x +
                horizontalX * width,

            y: startTop.y +
                horizontalY * width
        };

        const startBottom = {
            x: baselineX +
                verticalX * fontSize * descent,

            y: baselineY +
                verticalY * fontSize * descent
        };

        const endBottom = {
            x: startBottom.x +
                horizontalX * width,

            y: startBottom.y +
                horizontalY * width
        };

        const viewportQuad = [
            startTop,
            endTop,
            endBottom,
            startBottom
        ];

        /*
         * Calculate axis-aligned viewport bounds.
         */

        const viewportBounds =
            this.getBounds(viewportQuad);

        /*
         * Convert all four corners into original
         * PDF coordinates.
         */

        const pdfQuad = viewportQuad.map(point => {
            const converted =
                viewport.convertToPdfPoint(
                    point.x,
                    point.y
                );

            return {
                x: converted[0],
                y: converted[1]
            };
        });

        const pdfBounds =
            this.getBounds(pdfQuad);

        const angle =
            Math.atan2(
                horizontalY,
                horizontalX
            ) * 180 / Math.PI;

        const fontName =
            (item.fontName || "").toLowerCase();

        return {
            fontSize,

            fontFamily:
                style.fontFamily || "",

            fontWeight:
                /bold|black|heavy|demi/i.test(fontName)
                    ? "bold"
                    : "normal",

            fontStyle:
                /italic|oblique/i.test(fontName)
                    ? "italic"
                    : "normal",

            ascent,
            descent,

            angle,

            baselineX,
            baselineY,

            viewportQuad,
            pdfQuad,

            viewportBounds,
            pdfBounds
        };
    }

    /* =====================================================
       CALCULATE BOUNDING BOX
    ===================================================== */

    getBounds(points) {
        const xValues = points.map(
            point => point.x
        );

        const yValues = points.map(
            point => point.y
        );

        const left = Math.min(...xValues);
        const top = Math.min(...yValues);

        const right = Math.max(...xValues);
        const bottom = Math.max(...yValues);

        return {
            x: left,
            y: top,

            width: right - left,
            height: bottom - top,

            left,
            top,
            right,
            bottom
        };
    }

    /* =====================================================
       GROUP ITEMS INTO LINES
    ===================================================== */

    groupIntoLines(items) {
        const lines = [];

        for (const item of items) {
            const previousLine =
                lines[lines.length - 1];

            const canJoin = previousLine &&
                this.isSameLine(
                    previousLine,
                    item
                );

            if (canJoin) {
                const previousItem =
                    previousLine.items[
                        previousLine.items.length - 1
                    ];

                const separator =
                    this.needsSpace(
                        previousItem,
                        item
                    );

                previousLine.items.push(item);

                previousLine.text +=
                    (separator ? " " : "") +
                    item.text;

                previousLine.hasEOL =
                    previousLine.hasEOL ||
                    item.hasEOL;

                this.updateLineBounds(
                    previousLine,
                    item
                );

            } else {
                lines.push({
                    items: [item],

                    text: item.text,

                    x: item.x,
                    y: item.y,

                    width: item.width,
                    height: item.height,

                    bounds: {
                        ...item.viewportBounds
                    },

                    baselineX: item.baselineX,
                    baselineY: item.baselineY,

                    fontSize: item.fontSize,

                    angle: item.angle,

                    direction: item.direction,

                    hasEOL: item.hasEOL
                });
            }
        }

        return lines;
    }

    /* =====================================================
       CHECK WHETHER TWO ITEMS SHARE A LINE
    ===================================================== */

    isSameLine(line, item) {
        const angleDifference =
            this.getAngleDifference(
                line.angle,
                item.angle
            );

        if (angleDifference > 5) {
            return false;
        }

        const radians =
            line.angle * Math.PI / 180;

        const normalX =
            -Math.sin(radians);

        const normalY =
            Math.cos(radians);

        const deltaX =
            item.baselineX - line.baselineX;

        const deltaY =
            item.baselineY - line.baselineY;

        const perpendicularDistance =
            Math.abs(
                deltaX * normalX +
                deltaY * normalY
            );

        const tolerance = Math.max(
            2,
            Math.min(
                line.fontSize,
                item.fontSize
            ) * 0.45
        );

        return perpendicularDistance <= tolerance;
    }

    /* =====================================================
       ANGLE DIFFERENCE
    ===================================================== */

    getAngleDifference(first, second) {
        let difference =
            Math.abs(first - second) % 360;

        if (difference > 180) {
            difference = 360 - difference;
        }

        return difference;
    }

    /* =====================================================
       DETERMINE WHETHER ITEMS NEED A SPACE
    ===================================================== */

    needsSpace(previous, current) {
        if (
            !previous.text ||
            !current.text
        ) {
            return false;
        }

        if (
            /\s$/.test(previous.text) ||
            /^\s/.test(current.text)
        ) {
            return false;
        }

        const radians =
            previous.angle * Math.PI / 180;

        const directionX =
            Math.cos(radians);

        const directionY =
            Math.sin(radians);

        const previousEndX =
            previous.x +
            previous.width * directionX;

        const previousEndY =
            previous.y +
            previous.height / 2;

        const gap =
            (
                current.x - previousEndX
            ) * directionX +
            (
                current.baselineY - previous.baselineY
            ) * directionY;

        return gap >
            Math.max(1.5, previous.fontSize * 0.15);
    }

    /* =====================================================
       UPDATE LINE BOUNDS
    ===================================================== */

    updateLineBounds(line, item) {
        const left = Math.min(
            line.bounds.left,
            item.viewportBounds.left
        );

        const top = Math.min(
            line.bounds.top,
            item.viewportBounds.top
        );

        const right = Math.max(
            line.bounds.right,
            item.viewportBounds.right
        );

        const bottom = Math.max(
            line.bounds.bottom,
            item.viewportBounds.bottom
        );

        line.bounds = {
            x: left,
            y: top,

            width: right - left,
            height: bottom - top,

            left,
            top,
            right,
            bottom
        };

        line.x = left;
        line.y = top;

        line.width = right - left;
        line.height = bottom - top;

        line.fontSize = Math.max(
            line.fontSize,
            item.fontSize
        );
    }

    /* =====================================================
       GROUP LINES INTO BLOCKS
    ===================================================== */

    groupIntoBlocks(lines) {
        const blocks = [];

        for (const line of lines) {
            const previousBlock =
                blocks[blocks.length - 1];

            const previousLine =
                previousBlock
                    ? previousBlock.lines[
                        previousBlock.lines.length - 1
                    ]
                    : null;

            const sameOrientation =
                previousLine &&
                this.getAngleDifference(
                    previousLine.angle,
                    line.angle
                ) <= 5;

            const verticalGap = previousLine
                ? Math.abs(
                    line.bounds.top -
                    previousLine.bounds.bottom
                )
                : 0;

            const maximumGap = Math.max(
                4,
                line.fontSize * 1.8
            );

            if (
                previousBlock &&
                previousLine &&
                sameOrientation &&
                verticalGap <= maximumGap
            ) {
                previousBlock.lines.push(line);

                previousBlock.text +=
                    " " + line.text;

                this.updateBlockBounds(
                    previousBlock,
                    line
                );

            } else {
                blocks.push({
                    lines: [line],

                    text: line.text,

                    x: line.bounds.x,
                    y: line.bounds.y,

                    width: line.bounds.width,
                    height: line.bounds.height,

                    bounds: {
                        ...line.bounds
                    },

                    angle: line.angle
                });
            }
        }

        return blocks;
    }

    /* =====================================================
       UPDATE BLOCK BOUNDS
    ===================================================== */

    updateBlockBounds(block, line) {
        const left = Math.min(
            block.bounds.left,
            line.bounds.left
        );

        const top = Math.min(
            block.bounds.top,
            line.bounds.top
        );

        const right = Math.max(
            block.bounds.right,
            line.bounds.right
        );

        const bottom = Math.max(
            block.bounds.bottom,
            line.bounds.bottom
        );

        block.bounds = {
            x: left,
            y: top,

            width: right - left,
            height: bottom - top,

            left,
            top,
            right,
            bottom
        };

        block.x = left;
        block.y = top;

        block.width = right - left;
        block.height = bottom - top;
    }

    /* =====================================================
       PAGE STATISTICS
    ===================================================== */

    calculateStatistics(items, lines, blocks) {
        let characterCount = 0;

        const fonts = new Set();

        for (const item of items) {
            characterCount += item.text.length;

            if (item.fontName) {
                fonts.add(item.fontName);
            }
        }

        return {
            itemCount: items.length,

            lineCount: lines.length,

            blockCount: blocks.length,

            characterCount,

            wordCount: this.countWords(
                items.map(item => item.text).join(" ")
            ),

            fontCount: fonts.size,

            fonts: Array.from(fonts)
        };
    }

    /* =====================================================
       COUNT WORDS
    ===================================================== */

    countWords(text) {
        const trimmed = text.trim();

        if (!trimmed) {
            return 0;
        }

        return trimmed.split(/\s+/).length;
    }

    /* =====================================================
       EXTRACT ENTIRE DOCUMENT
    ===================================================== */

    async extractDocument(onProgress = null) {
        const pdfDocument = this.getDocument();

        const pages = [];

        for (
            let pageNumber = 1;
            pageNumber <= pdfDocument.numPages;
            pageNumber++
        ) {
            if (
                this.app.document.pdfDocument !== pdfDocument
            ) {
                throw new Error(
                    "The PDF changed during text extraction."
                );
            }

            const page =
                await this.extractPage(pageNumber);

            pages.push(page);

            if (typeof onProgress === "function") {
                onProgress({
                    currentPage: pageNumber,

                    totalPages: pdfDocument.numPages,

                    percentage: Math.round(
                        pageNumber /
                        pdfDocument.numPages *
                        100
                    )
                });
            }
        }

        return {
            totalPages: pages.length,

            pages,

            statistics:
                this.calculateDocumentStatistics(pages)
        };
    }

    /* =====================================================
       DOCUMENT STATISTICS
    ===================================================== */

    calculateDocumentStatistics(pages) {
        const statistics = {
            pageCount: pages.length,

            pagesWithText: 0,

            itemCount: 0,

            lineCount: 0,

            blockCount: 0,

            characterCount: 0,

            wordCount: 0
        };

        for (const page of pages) {
            const pageStats = page.statistics;

            if (pageStats.itemCount > 0) {
                statistics.pagesWithText++;
            }

            statistics.itemCount +=
                pageStats.itemCount;

            statistics.lineCount +=
                pageStats.lineCount;

            statistics.blockCount +=
                pageStats.blockCount;

            statistics.characterCount +=
                pageStats.characterCount;

            statistics.wordCount +=
                pageStats.wordCount;
        }

        return statistics;
    }

    /* =====================================================
       CLEAR CACHE
    ===================================================== */

    clear() {
        this.pages.clear();

        this.pdfDocument = null;
    }
}
