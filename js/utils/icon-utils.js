
const ICONS = {

// General actions  

"copy": `  
    <rect x="8" y="8" width="13" height="13" rx="2"/>  
    <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>  
`,  

"download": `  
    <path d="M12 3v12"/>  
    <path d="m7 10 5 5 5-5"/>  
    <path d="M5 17v3h14v-3"/>  
`,  

"folder-open": `  
    <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/>  
    <path d="M3 10h18"/>  
`,  

"x": `  
    <path d="m18 6-12 12"/>  
    <path d="m6 6 12 12"/>  
`,  

// Navigation  

"chevron-left": `  
    <path d="m15 18-6-6 6-6"/>  
`,  

"chevron-right": `  
    <path d="m9 18 6-6-6-6"/>  
`,
"arrow-left": `
    <path d="M19 12H5"/>
    <path d="m12 19-7-7 7-7"/>
`,

"arrow-right": `
    <path d="M5 12h14"/>
    <path d="m12 5 7 7-7 7"/>
`,

"check": `
    <path d="m5 12 4 4L19 6"/>
`,

"arrow-up": `  
    <path d="M12 19V5"/>  
    <path d="m6 11 6-6 6 6"/>  
`,  

"arrow-down": `  
    <path d="M12 5v14"/>  
    <path d="m18 13-6 6-6-6"/>  
`,  

// Panel controls  

"panel-top": `  
    <rect x="3" y="4" width="18" height="16" rx="2"/>  
    <path d="M3 9h18"/>  
    <path d="M8 9v11"/>  
    <path d="M13 14h4"/>  
    <path d="M13 17h4"/>  
`,  

"panel-left": `  
    <rect x="3" y="4" width="18" height="16" rx="2"/>  
    <path d="M9 4v16"/>  
    <path d="m14 9 3 3-3 3"/>  
`,  

// PDF operations  

"files": `  
    <path d="M7 3h8l4 4v14H7z"/>  
    <path d="M15 3v5h4"/>  
    <path d="M3 7v14h12"/>  
    <path d="M12 13h6"/>  
    <path d="m15 10 3 3-3 3"/>  
`,  

"file-output": `  
    <path d="M8 3h8l4 4v14H8z"/>  
    <path d="M16 3v5h4"/>  
    <path d="M4 7v14h12"/>  
    <path d="m12 12 3 3-3 3"/>  
    <path d="M15 15H9"/>  
`,  

"file-pdf": `  
    <path d="M6 2h9l5 5v15H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/>  
    <path d="M14 2v6h6"/>  
    <path d="M8 17h2a1.5 1.5 0 0 0 0-3H8v6"/>  
    <path d="M13 20v-6h1a3 3 0 0 1 0 6z"/>  
    <path d="M19 14h-2v6"/>  
`,  
  
// Shape tools  

"shapes": `  
    <rect x="3" y="3" width="8" height="8" rx="1"/>  
    <circle cx="17" cy="7" r="4"/>  
    <path d="m3 21 5-9 5 9z"/>  
    <path d="m17 13 4 4-4 4-4-4z"/>  
`,  

"rectangle": `  
    <rect x="3" y="5" width="18" height="14" rx="1"/>  
`,  

"rounded-rectangle": `  
    <rect x="3" y="5" width="18" height="14" rx="4"/>  
`,  

"ellipse": `  
    <ellipse cx="12" cy="12" rx="9" ry="6"/>  
`,  

"triangle": `  
    <path d="m12 3 10 18H2z"/>  
`,  

"right-triangle": `  
    <path d="M4 4v16h16z"/>  
`,  

"line": `  
    <path d="M4 20 20 4"/>  
`,  

"arrow": `  
    <path d="M4 20 20 4"/>  
    <path d="M10 4h10v10"/>  
`,  

"diamond": `  
    <path d="m12 2 10 10-10 10L2 12z"/>  
`,  

"star": `  
    <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3-6.2 3.3L7 14.2 2 9.3l6.9-1z"/>  
`,  
// Selection and controls
"edit": `
    <path d="m15 5 4 4"/>
    <path d="M4 20h4l11.5-11.5a2.8 2.8 0 0 0-4-4L4 16v4z"/>
`, 
"mouse-pointer": `
    <path d="M5 3 19 14 12.5 15.5 9 22Z"/>
`,

"mouse-pointer-2": `
    <path d="M4 2.5 20 15l-7 1.5-3.5 6z"/>
    <path d="m13 16 4 5"/>
`,

"minus": `  
    <path d="M5 12h14"/>  
`,  

"plus": `  
    <path d="M12 5v14"/>  
    <path d="M5 12h14"/>  
`,   

// Text tools  

"type": `  
    <path d="M4 7V4h16v3"/>  
    <path d="M12 4v16"/>  
    <path d="M8 20h8"/>  
`,  

"bold": `  
    <path d="M6 4h7a4 4 0 0 1 0 8H6z"/>  
    <path d="M6 12h8a4 4 0 0 1 0 8H6z"/>  
`,  

"italic": `  
    <path d="M19 4h-9"/>  
    <path d="M14 20H5"/>  
    <path d="m14 4-4 16"/>  
`,  

"underline": `  
    <path d="M6 3v7a6 6 0 0 0 12 0V3"/>  
    <path d="M4 21h16"/>  
`,  

"strikethrough": `  
    <path d="M4 12h16"/>  
    <path d="M7 5.5C7.8 4 9.5 3 12 3c3 0 5 1.5 5 3.5"/>  
    <path d="M17 18.5C16.2 20 14.5 21 12 21c-3 0-5-1.5-5-3.5"/>  
`,  

"double-strikethrough": `  
    <path d="M4 10h16"/>  
    <path d="M4 14h16"/>  
    <path d="M7 5.5C7.8 4 9.5 3 12 3c3 0 5 1.5 5 3.5"/>  
    <path d="M17 18.5C16.2 20 14.5 21 12 21c-3 0-5-1.5-5-3.5"/>  
`,  

// Highlight and colour tools  

"highlighter": `  
<path d="m14 4 6 6-9 9-6-6Z"  
    fill="#FDE047" stroke="currentColor" stroke-width="1.5"  
    stroke-linejoin="round"/>  
<path d="m14 4 2-2 6 6-2 2"  
    fill="#FACC15" stroke="currentColor" stroke-width="1.5"  
    stroke-linejoin="round"/>  
<path d="m5 13-2 2-1 6 6-1 3-3"  
    fill="#F59E0B" stroke="currentColor" stroke-width="1.5"  
    stroke-linejoin="round"/>

`,

"paintbrush":
    `<path d="M14 4 20 10 11 19 5 13Z"   fill="#F59E0B" stroke="currentColor" stroke-width="1.5"   stroke-linejoin="round"/>
     <path d="m14 4 2-2 6 6-2 2"   fill="#EF4444" stroke="currentColor" stroke-width="1.5"   stroke-linejoin="round"/>
     <path d="M5 13 3 15l-1 6 6-1 3-3"   fill="#D97706" stroke="currentColor" stroke-width="1.5"   stroke-linejoin="round"/>`  ,

"eraser": `  
    <rect  
        x="4"  
        y="5"  
        width="16"  
        height="14"  
        rx="2"  
    />  
    <path d="m5 18 14-12"/>  
`,

"palette":   `<path d="M12 3C12 3 6.5 9.5 6.5 13.5a5.5 5.5 0 0 0 11 0C17.5 9.5 12 3 12 3Z"   fill="#3B82F6" stroke="currentColor" stroke-width="1.5"/> 
    <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"   fill="none" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M4 22h16"   fill="none" stroke="#2563EB" stroke-width="3" stroke-linecap="round"/>` ,

// Drawing  

"pen-line": `  
    <path d="m4 20 4.5-1 10.8-10.8a2.1 2.1 0 0 0-3-3L5.5 16z"/>  
    <path d="m14.5 6.5 3 3"/>  
    <path d="M4 20h16"/>  
`,  

// Page rotation  

"rotate-ccw": `  
    <path d="M4 10a8 8 0 1 1 1 7"/>  
    <path d="M4 4v6h6"/>  
    <path d="M12 8v4l-3 2"/>  
`,  

"rotate-cw": `  
    <path d="M20 10a8 8 0 1 0-1 7"/>  
    <path d="M20 4v6h-6"/>  
    <path d="M12 8v4l3 2"/>  
`,  

// Zoom  

"zoom-out": `  
    <circle cx="10.5" cy="10.5" r="6.5"/>  
    <path d="m16 16 5 5"/>  
    <path d="M7.5 10.5h6"/>  
`,  

"zoom-in": `  
    <circle cx="10.5" cy="10.5" r="6.5"/>  
    <path d="m16 16 5 5"/>  
    <path d="M10.5 7.5v6"/>  
    <path d="M7.5 10.5h6"/>  
`,  

"scan": `  
    <rect x="5" y="3" width="14" height="18" rx="1"/>  
    <path d="M9 7H7v2"/>  
    <path d="m7 7 4 4"/>  
    <path d="M15 17h2v-2"/>  
    <path d="m17 17-4-4"/>  
`,  

// Delete  

"trash-2": `  
    <path d="M3 6h18"/>  
    <path d="M8 6V4h8v2"/>  
    <path d="m19 6-1 14H6L5 6"/>  
    <path d="M10 11v5"/>  
    <path d="M14 11v5"/>  
`

};

export function getIcon(name, options = {}) {

const iconContent = ICONS[name];  

if (!iconContent) {  
    console.warn(  
        `[PDF Editor Icons] Unknown icon: "${name}"`  
    );  

    return "";  
}  

const {  
    size = 20,  
    className = "pdf-icon",  
    strokeWidth = 1.8,  
    stroke = "currentColor",  
    fill = "none",  
    ariaLabel = ""  
} = options;  

const accessibility = ariaLabel  
    ? `role="img" aria-label="${escapeAttribute(ariaLabel)}"`  
    : `aria-hidden="true"`;  

return `  
    <svg  
        xmlns="http://www.w3.org/2000/svg"  
        class="${escapeAttribute(className)}"  
        width="${escapeAttribute(size)}"  
        height="${escapeAttribute(size)}"  
        viewBox="0 0 24 24"  
        fill="${escapeAttribute(fill)}"  
        stroke="${escapeAttribute(stroke)}"  
        stroke-width="${escapeAttribute(strokeWidth)}"  
        stroke-linecap="round"  
        stroke-linejoin="round"  
        ${accessibility}  
        focusable="false"  
    >  
        ${iconContent}  
    </svg>  
`;

}

function escapeAttribute(value) {

return String(value).replace(  
    /[&<>"']/g,  
    character => ({  
        "&": "&amp;",  
        "<": "&lt;",  
        ">": "&gt;",  
        '"': "&quot;",  
        "'": "&#39;"  
    })[character]  
);

}

export function hasIcon(name) {

return Object.prototype.hasOwnProperty.call(  
    ICONS,  
    name  
);

}

export function getIconNames() {

return Object.keys(ICONS);

}

export function loadIcons(root = document) {

const iconElements = root.querySelectorAll(  
    "[data-icon]"  
);  

iconElements.forEach(element => {  

    const iconName = element.dataset.icon;  

    if (!hasIcon(iconName)) {  
        console.warn(  
            `[PDF Editor Icons] Unknown icon: "${iconName}"`  
        );  

        return;  
    }  

    element.innerHTML = getIcon(iconName);  
});

}