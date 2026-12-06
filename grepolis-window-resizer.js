// ==UserScript==
// @name         Grepolis Universal Window Resizer
// @namespace    https://github.com/xDelle0/grepolis-window-resizer
// @version      2.0.0
// @description  Permette di ridimensionare liberamente qualsiasi finestra di Grepolis (Forum, Movimenti, Commerci, Report, Messaggi, ecc.)
// @author       xDelle0
// @match        https://*.grepolis.com/game/*
// @updateURL    https://raw.githubusercontent.com/xDelle0/grepolis-window-resizer/main/grepolis-window-resizer.user.js
// @downloadURL  https://raw.githubusercontent.com/xDelle0/grepolis-window-resizer/main/grepolis-window-resizer.user.js
// @grant        GM_addStyle
// @license      MIT
// ==/UserScript==

(function() {
    'use strict';

    const css = `
        /* Rimuove i limiti massimi su tutte le finestre di Grepolis */
        .gpwindow_frame,
        .ui-dialog {
            max-width: none !important;
            max-height: none !important;
        }

        /* Adatta il contenitore interno del corpo finestra */
        .gpwindow_frame .gpwindow_content,
        .ui-dialog .ui-dialog-content {
            width: 100% !important;
            max-width: none !important;
            max-height: none !important;
            box-sizing: border-box !important;
        }

        /* Espande in larghezza liste movimenti, commerci, forum e tabelle */
        .gpwindow_content .game_inner_box,
        .gpwindow_content .game_border,
        .gpwindow_content #forum,
        .gpwindow_content .forum_content,
        .gpwindow_content table.forum_table,
        .gpwindow_content .post_list,
        .gpwindow_content #commands_table,
        .gpwindow_content #trades_table,
        .gpwindow_content .town_movements_list {
            width: 100% !important;
            max-width: none !important;
            box-sizing: border-box !important;
        }

        /* Maniglia dorata di ridimensionamento in basso a destra */
        .custom-gp-resizer {
            position: absolute;
            right: 2px;
            bottom: 2px;
            width: 16px;
            height: 16px;
            background: linear-gradient(135deg, transparent 50%, #d4af37 50%);
            border-right: 2px solid #5c3a18;
            border-bottom: 2px solid #5c3a18;
            cursor: nwse-resize;
            z-index: 9999;
            opacity: 0.85;
            transition: opacity 0.15s;
        }

        .custom-gp-resizer:hover {
            opacity: 1;
        }
    `;

    if (typeof GM_addStyle !== 'undefined') {
        GM_addStyle(css);
    } else {
        const style = document.createElement('style');
        style.textContent = css;
        document.head.appendChild(style);
    }

    function updateWindowLayout(dialog, targetWidth, targetHeight) {
        const bodyHeight = Math.max(150, targetHeight - 34);
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (contentBox) {
            contentBox.style.setProperty('height', `${bodyHeight}px`, 'important');
        }

        const forumEl = dialog.querySelector('#forum');
        if (forumEl) {
            forumEl.style.setProperty('height', `${bodyHeight}px`, 'important');
            const listHeight = Math.max(200, targetHeight - 165);
            const forumScrolls = dialog.querySelectorAll(
                '#forum .jspContainer, #forum .thread_list, #forum .post_list, #forum_threads, #forum_posts, #forum .forum_content'
            );
            forumScrolls.forEach(el => {
                el.style.setProperty('height', `${listHeight}px`, 'important');
                el.style.setProperty('max-height', `${listHeight}px`, 'important');
                el.style.setProperty('overflow-y', 'auto', 'important');
            });
        } else {
            const innerScrollHeight = Math.max(120, targetHeight - 95);
            const genericScrolls = dialog.querySelectorAll(
                '.gpwindow_content .jspContainer, .gpwindow_content .scroll_content, .gpwindow_content .game_list_footer'
            );
            genericScrolls.forEach(el => {
                if (el.classList.contains('jspContainer') || el.classList.contains('scroll_content')) {
                    el.style.setProperty('height', `${innerScrollHeight}px`, 'important');
                    el.style.setProperty('max-height', `${innerScrollHeight}px`, 'important');
                    el.style.setProperty('width', '100%', 'important');
                }
            });
        }

        if (typeof window.$ !== 'undefined') {
            window.$(dialog).find('.jspContainer').each(function() {
                const parent = window.$(this).parent();
                if (!forumEl) {
                    const innerScrollHeight = Math.max(120, targetHeight - 95);
                    parent.css({ height: `${innerScrollHeight}px`, width: '100%' });
                }
                const api = parent.data('jsp');
                if (api && typeof api.reinitialise === 'function') {
                    api.reinitialise();
                }
            });
        }
    }

    function attachResizer(dialog) {
        if (!dialog || dialog.dataset.universalResizerAttached) return;
        const rect = dialog.getBoundingClientRect();
        if (rect.width < 200 || rect.height < 120) return;

        dialog.dataset.universalResizerAttached = 'true';

        const minWidth = Math.min(rect.width, 320);
        const minHeight = Math.min(rect.height, 200);

        const handle = document.createElement('div');
        handle.className = 'custom-gp-resizer';
        handle.title = 'Trascina per ridimensionare la finestra';
        dialog.appendChild(handle);

        let isResizing = false;
        let startX, startY, startWidth, startHeight;

        handle.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            isResizing = true;
            startX = e.clientX;
            startY = e.clientY;
            const currentRect = dialog.getBoundingClientRect();
            startWidth = currentRect.width;
            startHeight = currentRect.height;
            document.body.style.cursor = 'nwse-resize';
        });

        document.addEventListener('mousemove', (e) => {
            if (!isResizing) return;
            const newWidth = Math.max(minWidth, startWidth + (e.clientX - startX));
            const newHeight = Math.max(minHeight, startHeight + (e.clientY - startY));

            dialog.style.setProperty('width', `${newWidth}px`, 'important');
            dialog.style.setProperty('height', `${newHeight}px`, 'important');
            updateWindowLayout(dialog, newWidth, newHeight);
        });

        document.addEventListener('mouseup', () => {
            if (!isResizing) return;
            isResizing = false;
            document.body.style.cursor = '';
            const finalRect = dialog.getBoundingClientRect();
            updateWindowLayout(dialog, finalRect.width, finalRect.height);
            window.dispatchEvent(new Event('resize'));
        });
    }

    const observer = new MutationObserver(() => {
        const windows = document.querySelectorAll('.gpwindow_frame, .ui-dialog');
        windows.forEach(dialog => {
            attachResizer(dialog);

            if (dialog.dataset.universalResizerAttached && dialog.style.height) {
                const w = parseInt(dialog.style.width, 10);
                const h = parseInt(dialog.style.height, 10);
                if (w && h) {
                    updateWindowLayout(dialog, w, h);
                }
            }
        });
    });

    observer.observe(document.body, { childList: true, subtree: true });
})();