// ==UserScript==
// @name         Grepolis Universal Window Resizer
// @namespace    https://github.com/xDelle0/grepolis-window-resizer
// @version      5.15.5
// @description  Ridimensiona qualsiasi finestra di Grepolis con caricamento completo città in Cultura, colonne Edifici dinamiche e barra controlli sempre visibile
// @author       xDelle0
// @match        https://*.grepolis.com/game/*
// @updateURL    https://raw.githubusercontent.com/xDelle0/grepolis-window-resizer/main/grepolis-window-resizer.user.js
// @downloadURL  https://raw.githubusercontent.com/xDelle0/grepolis-window-resizer/main/grepolis-window-resizer.user.js
// @grant        GM_addStyle
// @grant        unsafeWindow
// @license      MIT
// ==/UserScript==

(function() {
    'use strict';

    let isUpdating = false;
    const cultureObservers = new WeakMap();

    const css = `
        /* Rimuove i vincoli massimi sulla finestra esterna */
        .gpwindow_frame,
        .ui-dialog {
            max-width: none !important;
            max-height: none !important;
            box-sizing: border-box !important;
        }

        /* Cornice pulita e azzeramento dei margini negativi di centratura di Grepolis */
        .gpwindow_frame.gp-custom-resized,
        .ui-dialog.gp-custom-resized {
            margin-left: 0 !important;
            margin-top: 0 !important;
            transform: none !important;
            background-color: #f4e6c3 !important;
            border: 2px solid #3b240d !important;
            border-radius: 4px !important;
            /* Cornice a fasce (oro, legno scuro, filo dorato): è un'ombra, quindi non sposta il contenuto */
            box-shadow:
                0 0 0 3px #b8944e,
                0 0 0 7px #4a2d10,
                0 0 0 8px #d4af37,
                0 0 0 10px #1c1007,
                0 8px 30px 10px rgba(0, 0, 0, 0.65) !important;
        }

        .gpwindow_frame.gp-custom-resized > .gpwindow_left,
        .gpwindow_frame.gp-custom-resized > .gpwindow_right,
        .gpwindow_frame.gp-custom-resized > .gpwindow_bottom {
            display: none !important;
        }

        .gpwindow_frame.gp-custom-resized > .gpwindow_top,
        .ui-dialog.gp-custom-resized > .ui-dialog-titlebar {
            width: 100% !important;
            max-width: none !important;
            box-sizing: border-box !important;
        }

        /* Corpo principale della finestra con spazio riservato in basso per la barra controlli */
        .gpwindow_frame.gp-custom-resized .gpwindow_content,
        .ui-dialog.gp-custom-resized .ui-dialog-content {
            position: relative !important;
            left: 0 !important;
            right: 0 !important;
            width: 100% !important;
            max-width: none !important;
            max-height: none !important;
            padding-bottom: 24px !important;
            background-color: #f4e6c3 !important;
            box-sizing: border-box !important;
            overflow-x: auto !important;
        }

        /* Espansione pulita dei contenitori principali */
        .gp-custom-resized #overviews_content,
        .gp-custom-resized .overview_container,
        .gp-custom-resized #forum,
        .gp-custom-resized .forum_content,
        .gp-custom-resized table.forum_table,
        .gp-custom-resized #commands_table,
        .gp-custom-resized #trades_table {
            width: 100% !important;
            max-width: none !important;
            box-sizing: border-box !important;
        }

        /* Cultura: le città non devono galleggiare dentro la griglia */
        .gp-custom-resized #culture_overview_towns > li.town_item {
            float: none !important;
            margin: 0 0 4px 0 !important;
        }

        /* Edifici (#building_overview_container): espansione orizzontale */
        .gp-custom-resized #building_overview_container,
        .gp-custom-resized #building_overview_container li[id^="ov_town_"],
        .gp-custom-resized #building_overview_container .game_header {
            width: 100% !important;
            max-width: none !important;
            box-sizing: border-box !important;
        }

        /* Schede tutte visibili: niente sfumature ai lati */
        .menu_wrapper.gp-tabs-all::before,
        .menu_wrapper.gp-tabs-all::after,
        .menu_wrapper.gp-tabs-all .menu_inner::before,
        .menu_wrapper.gp-tabs-all .menu_inner::after {
            display: none !important;
        }

        .menu_wrapper.gp-tabs-all,
        .menu_wrapper.gp-tabs-all .menu_inner,
        .menu_wrapper.gp-tabs-all li {
            -webkit-mask-image: none !important;
            mask-image: none !important;
            opacity: 1 !important;
            filter: none !important;
        }

        /* Fix sovrapposizione etichetta GRCRTools nella barra schede */
        .gpwindow_frame .tab_bar a,
        .ui-dialog .tab_bar a {
            position: relative !important;
            left: auto !important;
            top: auto !important;
        }

        /* Barra controlli sempre visibile ancorata al bordo inferiore destro della finestra */
        .custom-gp-controls {
            position: absolute;
            right: 2px;
            bottom: 2px;
            display: flex;
            align-items: center;
            gap: 3px;
            padding: 2px 3px;
            background: rgba(18, 14, 10, 0.92);
            border: 1px solid #8c6d32;
            border-radius: 3px;
            box-shadow: 0 1px 4px rgba(0, 0, 0, 0.55);
            z-index: 99999;
            pointer-events: auto;
        }

        .gpwindow_frame.gp-custom-resized > .custom-gp-controls,
        .ui-dialog.gp-custom-resized > .custom-gp-controls {
            right: 1px;
            bottom: 1px;
            border-right: none;
            border-bottom: none;
            border-radius: 4px 0 0 0;
        }

        .custom-gp-btn {
            width: 16px;
            height: 16px;
            line-height: 14px;
            text-align: center;
            font-size: 11px;
            font-weight: bold;
            color: #f3d285;
            background: #241e18;
            border: 1px solid #b58d3d;
            border-radius: 2px;
            cursor: pointer;
            opacity: 1;
            pointer-events: auto;
            transition: background 0.15s, border-color 0.15s, color 0.15s;
            user-select: none;
        }

        .custom-gp-btn:hover {
            background: #3d3328;
            border-color: #ffe5a3;
            color: #ffffff;
        }

        /* Triangolo nero ben visibile nell'angolo preciso */
        .custom-gp-resizer {
            width: 16px;
            height: 16px;
            flex-shrink: 0;
            background:
                linear-gradient(135deg,
                    transparent 42%,
                    #d4af37 42%,
                    #d4af37 49%,
                    #0a0a0a 49%,
                    #0a0a0a 63%,
                    #888888 63%,
                    #888888 68%,
                    #0a0a0a 68%,
                    #0a0a0a 79%,
                    #888888 79%,
                    #888888 84%,
                    #0a0a0a 84%
                );
            cursor: nwse-resize;
            opacity: 1;
        }

        .custom-gp-resizer:hover {
            filter: brightness(1.25);
        }
    `;

    if (typeof GM_addStyle !== 'undefined') {
        GM_addStyle(css);
    } else {
        const style = document.createElement('style');
        style.textContent = css;
        document.head.appendChild(style);
    }

    // 1. Commercio: schede alla larghezza originale (più città per riga) e comandi raggruppati al centro
    function applyTradeGeometricFix(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return false;

        const wrapper = contentBox.querySelector('#trade_overview_wrapper');
        const towns = contentBox.querySelector('#trade_overview_towns_wrapper');
        const list = contentBox.querySelector('#trade_overview_towns');
        const selected = contentBox.querySelector('#trade_selected');
        if (!wrapper || !towns || !list || !selected) return false;

        const CARD = 260;    // larghezza originale di una scheda città
        const OPTIONS = 270; // larghezza del blocco centrale in basso

        const bottom = stretchToBottom(dialog, contentBox, wrapper.parentElement);
        contentBox.style.setProperty('overflow-x', 'hidden', 'important');
        setCultureStyles(wrapper.parentElement, { 'left': '0', 'margin-left': '0' });

        setCultureStyles(wrapper, { 'height': `${Math.floor(bottom - wrapper.getBoundingClientRect().top)}px` });
        setCultureStyles(selected, { 'top': 'auto', 'bottom': '0' });

        const listH = Math.max(150, Math.floor(selected.getBoundingClientRect().top - towns.getBoundingClientRect().top - 2));
        setCultureStyles(towns, { 'height': `${listH}px`, 'max-height': `${listH}px`, 'overflow-x': 'hidden' });

        setCultureStyles(list, {
            'display': 'grid',
            'grid-template-columns': `repeat(auto-fill, ${CARD}px)`,
            'justify-content': 'space-evenly',
            'align-content': 'start'
        });
        list.querySelectorAll(':scope > li.trade_town_wrapper').forEach(item => {
            setCultureStyles(item, { 'width': `${CARD}px`, 'float': 'none', 'margin': '0' });
            const card = item.querySelector(':scope > .trade_town');
            if (card) setCultureStyles(card, { 'width': 'auto' });
        });

        // Mittente, risorse e destinatario vicini, come nella finestra standard
        const side = Math.max(0, Math.floor((selected.clientWidth - 2 * CARD - OPTIONS) / 2));
        const from = selected.querySelector('#trade_selected_from');
        const to = selected.querySelector('#trade_selected_to');
        const options = selected.querySelector('#trade_options');
        if (from) setCultureStyles(from, { 'width': `${CARD}px`, 'margin-left': `${side}px` });
        if (to) setCultureStyles(to, { 'width': `${CARD}px`, 'margin-right': `${side}px` });
        [from, to].forEach(el => {
            const card = el && el.querySelector(':scope > .trade_town');
            if (card) setCultureStyles(card, { 'width': 'auto' });
        });
        if (options) {
            setCultureStyles(options, { 'left': `${side + CARD}px`, 'right': 'auto', 'width': `${OPTIONS}px` });
            const resources = options.querySelector('#res_container');
            if (resources) setCultureStyles(resources, { 'width': `${OPTIONS}px`, 'margin': '0 auto' });
            const buttons = options.querySelector('#trade_buttons');
            if (buttons) {
                setCultureStyles(buttons, { 'left': '0', 'right': '0', 'width': '166px', 'margin-left': 'auto', 'margin-right': 'auto' });
            }
        }

        return true;
    }

    // Il gioco mette la classe "hidden" sulle città che crede fuori schermo: la rimuove
    // e continua a farlo quando il gioco la rimette (scroll, filtri, aggiornamenti)
    function revealHiddenTowns(townsList) {
        const reveal = () => {
            townsList.querySelectorAll(':scope > li.town_item.hidden, :scope > li[id^="ov_town_"].hidden').forEach(li => li.classList.remove('hidden'));
        };
        reveal();

        if (cultureObservers.has(townsList)) return;
        const townsObserver = new MutationObserver(reveal);
        townsObserver.observe(townsList, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        cultureObservers.set(townsList, townsObserver);
    }

    // Applica stili inline salvando quelli originali, per poterli ripristinare
    function setCultureStyles(el, styles) {
        if (el.dataset.gpCultureStyle === undefined) {
            el.dataset.gpCultureStyle = el.getAttribute('style') || '';
        }
        Object.entries(styles).forEach(([prop, value]) => {
            el.style.setProperty(prop, value, 'important');
        });
    }

    // Allunga e allarga il contenitore indicato e tutti quelli sopra di lui, fino al fondo
    // della finestra (26px restano alla barra controlli). Restituisce il fondo utile
    function stretchToBottom(dialog, contentBox, innermost) {
        const dialogBottom = dialog.getBoundingClientRect().bottom;
        const bottom = dialogBottom - 26;
        contentBox.style.setProperty('height', `${Math.floor(dialogBottom - contentBox.getBoundingClientRect().top - 2)}px`, 'important');

        const chain = [];
        for (let el = innermost; el && el !== contentBox; el = el.parentElement) {
            chain.unshift(el); // dal più esterno al più interno
        }
        chain.forEach(el => {
            const h = Math.max(180, Math.floor(bottom - el.getBoundingClientRect().top));
            setCultureStyles(el, {
                'width': '100%',
                'max-width': 'none',
                'height': `${h}px`,
                'max-height': 'none',
                'box-sizing': 'border-box'
            });
        });

        return bottom;
    }

    // 2. Cultura: la griglia segue la finestra in larghezza e in altezza
    function applyCultureGeometricFix(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return false;

        const wrapper = contentBox.querySelector('#culture_overview_wrapper');
        const townsList = contentBox.querySelector('#culture_overview_towns');
        if (!wrapper || !townsList) return false;

        const bottom = stretchToBottom(dialog, contentBox, wrapper.parentElement);

        // Riepilogo (punti cultura, punti battaglia, "Inizia ovunque"): è fuori dal wrapper,
        // ha larghezza fissa e va centrato in fondo alla finestra
        const summary = contentBox.querySelector('#culture_points_overview_bottom');
        let listBottom = bottom;
        if (summary) {
            setCultureStyles(summary, {
                'left': '0',
                'right': '0',
                'top': 'auto',
                'bottom': '0',
                'margin-left': 'auto',
                'margin-right': 'auto'
            });
            const summaryRect = summary.getBoundingClientRect();
            if (summaryRect.height > 0) listBottom = Math.min(bottom, summaryRect.top - 2);
        }

        const wrapperH = Math.max(180, Math.floor(listBottom - wrapper.getBoundingClientRect().top));
        // Colonna flessibile: l'elenco prende lo spazio libero, la barra riepilogo resta sotto
        setCultureStyles(wrapper, {
            'display': 'flex',
            'flex-direction': 'column',
            'position': 'relative',
            'width': '100%',
            'max-width': 'none',
            'height': `${wrapperH}px`,
            'max-height': 'none',
            'overflow': 'hidden',
            'box-sizing': 'border-box'
        });

        // Lo spazio vuoto che il gioco lascia sotto l'elenco non serve più
        if (summary) {
            Array.from(wrapper.children).forEach(el => {
                if (el !== townsList && el.childElementCount === 0 && el.tagName === 'DIV') {
                    setCultureStyles(el, { 'display': 'none' });
                }
            });
        }

        // Larghezza naturale di una città, misurata una volta sola
        const firstTown = townsList.querySelector('li.town_item');
        if (firstTown && !townsList.dataset.gpItemWidth && firstTown.offsetWidth > 0) {
            townsList.dataset.gpItemWidth = firstTown.offsetWidth;
        }
        const itemW = parseFloat(townsList.dataset.gpItemWidth) || 170;

        // Tante colonne quante ne entrano, con lo spazio residuo distribuito tra loro
        setCultureStyles(townsList, {
            'display': 'grid',
            'grid-template-columns': `repeat(auto-fill, minmax(${itemW}px, 1fr))`,
            'justify-items': 'center',
            'align-content': 'start',
            'width': '100%',
            'max-width': 'none',
            'flex': '1 1 0',
            'min-height': '0',
            'height': 'auto',
            'max-height': 'none',
            'overflow-y': 'auto',
            'overflow-x': 'hidden',
            'box-sizing': 'border-box'
        });

        revealHiddenTowns(townsList);

        return true;
    }

    // 3. Edifici: mostra tutte le colonne che ci stanno e le distribuisce su tutta la larghezza
    function applyBuildingsFix(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return false;

        const container = contentBox.querySelector('#building_overview_container');
        const list = contentBox.querySelector('#building_overview');
        if (!container || !list) return false;

        const headers = Array.from(container.querySelectorAll('#fixed_table_header > .building_header'));
        if (!headers.length) return false;

        stretchToBottom(dialog, contentBox, container);
        contentBox.style.setProperty('overflow-x', 'hidden', 'important');

        // Altezza: l'elenco arriva fino alla barra "Pagina"
        const footer = container.querySelector('.game_list_footer');
        if (footer) {
            setCultureStyles(footer, { 'width': '100%', 'box-sizing': 'border-box' });
            const listH = Math.floor(footer.getBoundingClientRect().top - list.getBoundingClientRect().top - 2);
            if (listH > 150) {
                setCultureStyles(list, { 'height': `${listH}px`, 'max-height': `${listH}px` });
            }
        }

        revealHiddenTowns(list);

        const COL = 41; // larghezza originale di una colonna
        const townInfo = list.querySelector('.towninfo');
        const infoW = (townInfo && townInfo.offsetWidth) || 152;
        const free = list.clientWidth - infoW;
        const total = headers.length;

        // Se non ci stanno tutte, restano 30px per la freccia
        const allFit = free >= total * COL;
        const usable = allFit ? free : free - 30;
        const count = allFit ? total : Math.floor(usable / COL);
        const arrow = container.querySelector('#fixed_table_header .game_arrow_right, #fixed_table_header .game_arrow_left');
        if (count < 13) return true;

        const colW = Math.floor(usable / count);
        const start = !allFit && container.dataset.gpPage === '1' ? total - count : 0;
        const isShown = idx => idx >= start && idx < start + count;

        headers.forEach((header, idx) => {
            if (header.dataset.gpBaseMargin === undefined) {
                header.dataset.gpBaseMargin = parseFloat(getComputedStyle(header).marginLeft) || 0;
            }
        });
        // Il primo margine tiene lo spazio della colonna con i nomi delle città
        const firstMargin = parseFloat(headers[0].dataset.gpBaseMargin) || 0;
        const extra = colW - COL;
        headers.forEach((header, idx) => {
            const base = idx === start ? firstMargin : 0;
            setCultureStyles(header, {
                'display': isShown(idx) ? 'block' : 'none',
                'margin-left': `${base + Math.floor(extra / 2)}px`,
                'margin-right': `${Math.ceil(extra / 2)}px`
            });
        });

        list.querySelectorAll(':scope > li').forEach(row => {
            row.querySelectorAll(':scope > [data-buildingid]').forEach((cell, idx) => {
                setCultureStyles(cell, {
                    'display': isShown(idx) ? 'flex' : 'none',
                    'flex': `0 0 ${colW}px`,
                    'width': `${colW}px`,
                    'box-sizing': 'border-box'
                });
            });
        });

        if (arrow) {
            setCultureStyles(arrow, { 'display': allFit ? 'none' : 'block' });
            // Quando non ci stanno tutte, la freccia passa dalle prime alle ultime colonne
            arrow.dataset.gpPaging = allFit ? '' : 'true';
            if (!arrow.dataset.gpBound) {
                arrow.dataset.gpBound = 'true';
                arrow.addEventListener('click', e => {
                    if (!arrow.dataset.gpPaging) return;
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    container.dataset.gpPage = container.dataset.gpPage === '1' ? '0' : '1';
                    applyBuildingsFix(dialog);
                }, true);
            }
        }

        return true;
    }

    // 4. Truppe esterne: elenco a tutta larghezza, con 2 o 3 riquadri per riga
    function applyOuterTroopsFix(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return false;

        const box = contentBox.querySelector('#outer_troops_box');
        const list = contentBox.querySelector('#outer_troops_list');
        if (!box || !list) return false;

        const bottom = stretchToBottom(dialog, contentBox, box);
        contentBox.style.setProperty('overflow-x', 'hidden', 'important');

        // L'elenco si ferma appena sopra i pulsanti "Riporta indietro"
        const footer = box.querySelector('.game_list_footer');
        const footerH = footer ? footer.getBoundingClientRect().height : 0;
        const listH = Math.max(150, Math.floor(bottom - list.getBoundingClientRect().top - footerH - 4));

        setCultureStyles(list, {
            'width': '100%',
            'max-width': 'none',
            'margin-left': '0',
            'margin-right': '0',
            'height': `${listH}px`,
            'max-height': `${listH}px`,
            'overflow-y': 'auto',
            'overflow-x': 'hidden',
            'box-sizing': 'border-box'
        });

        // Una colonna ogni 420px circa, al massimo 3
        const columns = Math.min(3, Math.max(1, Math.floor(list.clientWidth / 420)));
        setCultureStyles(list, {
            'display': 'grid',
            'grid-template-columns': `repeat(${columns}, minmax(0, 1fr))`,
            'align-content': 'start'
        });

        list.querySelectorAll(':scope > li').forEach(item => {
            setCultureStyles(item, {
                'width': 'auto',
                'float': 'none',
                'margin': '0',
                'border-right': '1px solid #d0be97',
                'box-sizing': 'border-box'
            });
        });

        return true;
    }

    // 5. Panoramica truppa: 2 o 3 città per riga, su tutta la larghezza
    function applyUnitsOverviewFix(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return false;

        const scroller = contentBox.querySelector('#town_units_overview');
        const list = contentBox.querySelector('#unit_overview_town_list');
        if (!scroller || !list) return false;

        const bottom = stretchToBottom(dialog, contentBox, scroller.parentElement);
        contentBox.style.setProperty('overflow-x', 'hidden', 'important');

        // L'elenco si ferma sopra la barra "Mostra tutte le truppe"
        const footer = contentBox.querySelector('#outer_troops');
        const listBottom = footer ? Math.min(bottom, footer.getBoundingClientRect().top - 2) : bottom;
        const height = Math.max(150, Math.floor(listBottom - scroller.getBoundingClientRect().top));
        setCultureStyles(scroller, {
            'width': '100%',
            'height': `${height}px`,
            'max-height': `${height}px`,
            'overflow-y': 'auto',
            'overflow-x': 'hidden',
            'box-sizing': 'border-box'
        });

        setCultureStyles(list, {
            'width': '100%',
            'max-width': 'none',
            'margin': '0',
            'padding': '0 4px',
            'box-sizing': 'border-box'
        });

        // Una colonna ogni 500px circa, al massimo 3
        const columns = Math.min(3, Math.max(1, Math.floor(list.clientWidth / 500)));
        setCultureStyles(list, {
            'display': 'grid',
            'grid-template-columns': `repeat(${columns}, minmax(0, 1fr))`,
            'column-gap': '6px',
            'align-content': 'start',
            'grid-auto-rows': '1fr' // tutte le righe alte quanto il riquadro più alto
        });

        list.querySelectorAll(':scope > li.town_item').forEach(item => {
            setCultureStyles(item, { 'display': 'flex', 'flex-direction': 'column', 'width': 'auto', 'margin': '0 0 6px 0', 'float': 'none' });
            // La cornice interna si allunga fino a riempire il riquadro
            item.querySelectorAll('.box.middle.left, .box.middle.right, .box.middle.center').forEach(el => {
                setCultureStyles(el, { 'display': 'flex', 'flex-direction': 'column', 'flex': '1 0 auto' });
            });
            item.querySelectorAll('.box_content').forEach(el => {
                setCultureStyles(el, { 'flex': '1 0 auto', 'height': 'auto' });
            });
            item.querySelectorAll('.box_content, .queues').forEach(el => {
                setCultureStyles(el, { 'width': 'auto' });
            });
            item.querySelectorAll('.current_units').forEach(el => {
                setCultureStyles(el, { 'width': 'auto', 'height': 'auto', 'min-height': '69px' });
            });
        });

        revealHiddenTowns(list);

        return true;
    }

    // 6. Dei: 2 o 3 città per riga, con la barra del favore sempre in fondo
    function applyGodsFix(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return false;

        const scroller = contentBox.querySelector('#gods_overview_wrapper');
        const list = contentBox.querySelector('#gods_overview_towns');
        if (!scroller || !list) return false;

        const bottom = stretchToBottom(dialog, contentBox, scroller.parentElement);
        contentBox.style.setProperty('overflow-x', 'hidden', 'important');

        const bar = contentBox.querySelector('#gods_overview_bottom');
        let listBottom = bottom;
        if (bar) {
            setCultureStyles(bar, { 'top': 'auto', 'bottom': '0', 'left': '0', 'width': '100%' });
            listBottom = Math.min(bottom, bar.getBoundingClientRect().top - 8);
        }

        const height = Math.max(150, Math.floor(listBottom - scroller.getBoundingClientRect().top));
        setCultureStyles(scroller, {
            'width': '100%',
            'height': `${height}px`,
            'max-height': `${height}px`,
            'overflow-y': 'auto',
            'overflow-x': 'hidden',
            'box-sizing': 'border-box'
        });

        setCultureStyles(list, {
            'width': '100%',
            'max-width': 'none',
            'margin': '0',
            'padding': '0 4px',
            'box-sizing': 'border-box'
        });
        const columns = Math.min(3, Math.max(1, Math.floor(list.clientWidth / 500)));
        setCultureStyles(list, {
            'display': 'grid',
            'grid-template-columns': `repeat(${columns}, minmax(0, 1fr))`,
            'column-gap': '6px',
            'align-content': 'start'
        });

        list.querySelectorAll(':scope > li.town_item').forEach(item => {
            setCultureStyles(item, { 'display': 'block', 'width': 'auto', 'margin': '0 0 6px 0', 'float': 'none' });
            item.querySelectorAll('.box.middle.center, .town_inner_field').forEach(el => {
                setCultureStyles(el, { 'width': 'auto' });
            });
            // Stessa altezza per tutti i riquadri, con o senza unità mitiche
            item.querySelectorAll('.current_myth_units').forEach(el => {
                setCultureStyles(el, { 'min-height': '62px', 'box-sizing': 'border-box' });
            });
        });

        revealHiddenTowns(list);

        return true;
    }

    // 7. Caverne: griglia a tutta larghezza
    function applyHidesFix(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return false;

        const scroller = contentBox.querySelector('#hides_overview_wrapper');
        const list = contentBox.querySelector('#hides_overview_towns');
        if (!scroller || !list) return false;

        stretchToBottom(dialog, contentBox, scroller.parentElement);
        contentBox.style.setProperty('overflow-x', 'hidden', 'important');

        // Barra "Conserva / Aggiungi argento": in fondo e centrata
        let listBottom = scroller.parentElement.getBoundingClientRect().bottom;
        const bar = contentBox.querySelector('#hides_overview_bottom');
        if (bar) {
            setCultureStyles(bar, { 'top': 'auto', 'bottom': '0', 'left': '0', 'width': '100%' });
            bar.querySelectorAll('.dropdown_border').forEach(el => {
                setCultureStyles(el, { 'width': 'auto' });
            });
            const controls = bar.querySelector('.store_iron_interaction_wrapper');
            if (controls) {
                setCultureStyles(controls, { 'margin-left': 'auto', 'margin-right': 'auto' });
            }
            listBottom = bar.getBoundingClientRect().top - 4;
        }

        const height = Math.max(150, Math.floor(listBottom - scroller.getBoundingClientRect().top));
        setCultureStyles(scroller, {
            'width': '100%',
            'height': `${height}px`,
            'max-height': `${height}px`,
            'overflow-y': 'auto',
            'overflow-x': 'hidden',
            'box-sizing': 'border-box'
        });

        setCultureStyles(list, {
            'display': 'grid',
            'grid-template-columns': 'repeat(auto-fill, minmax(184px, 1fr))',
            'justify-items': 'center',
            'align-content': 'start',
            'width': '100%',
            'max-width': 'none',
            'margin': '0',
            'box-sizing': 'border-box'
        });
        list.querySelectorAll(':scope > li.town_item').forEach(item => {
            setCultureStyles(item, { 'margin': '0', 'float': 'none' });
        });

        revealHiddenTowns(list);

        return true;
    }

    // 8. Reclutamento: niente taglio a sinistra, tutta larghezza e "Recluta" al centro
    function applyRecruitFix(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return false;

        const root = contentBox.querySelector('#recruit_overview');
        const list = contentBox.querySelector('#recruit_town_list');
        if (!root || !list) return false;

        const bottom = stretchToBottom(dialog, contentBox, root);
        contentBox.style.setProperty('overflow-x', 'hidden', 'important');

        // Il gioco sposta il pannello di 9px a sinistra, tagliando i nomi delle città
        setCultureStyles(root.parentElement, { 'left': '0', 'margin-left': '0' });

        root.querySelectorAll('#recruit_control, :scope > .divider, .horizontal_scroll_area, #recruit_general_fields, #recruit_general_fields > .divider, #recruit_town_list, .recruit_button_section').forEach(el => {
            setCultureStyles(el, { 'width': '100%', 'max-width': 'none', 'box-sizing': 'border-box' });
        });

        const buttonSection = root.querySelector('.recruit_button_section');
        const button = root.querySelector('#btn_recruit_units');
        if (buttonSection && button) {
            setCultureStyles(buttonSection, { 'text-align': 'center' });
            setCultureStyles(button, { 'display': 'block', 'width': 'fit-content', 'margin-left': 'auto', 'margin-right': 'auto', 'left': '0', 'float': 'none' });
        }

        // Il pulsante "Recluta" sta sotto l'area scorrevole: va lasciato il suo spazio
        const buttonH = Math.max(40, buttonSection ? Math.ceil(buttonSection.getBoundingClientRect().height) : 0);
        const areaBottom = bottom - buttonH;
        const area = root.querySelector('.horizontal_scroll_area');
        if (area) {
            setCultureStyles(area, { 'height': `${Math.floor(areaBottom - area.getBoundingClientRect().top)}px`, 'overflow': 'hidden' });
        }

        const listH = Math.max(150, Math.floor(areaBottom - list.getBoundingClientRect().top));
        setCultureStyles(list, { 'height': `${listH}px`, 'max-height': `${listH}px` });

        // Il gioco disegna solo le righe visibili: se l'altezza cambia, va avvisato
        if (list.dataset.gpHeight !== String(listH)) {
            list.dataset.gpHeight = String(listH);
            setTimeout(() => list.dispatchEvent(new Event('scroll', { bubbles: true })), 0);
        }

        layoutRecruitUnits(dialog, root, list);

        return true;
    }

    // Affianca le 3 pagine di unità: mostra quelle che ci stanno, le altre nella pagina successiva
    function layoutRecruitUnits(dialog, root, list) {
        const header = root.querySelector('#recruit_general_fields .tab_general_unit_types');
        if (!header) return;

        const cellsOf = tab => Array.from(tab.querySelectorAll(':scope > .js-page > table > tbody > tr > td'));
        const total = cellsOf(header).length;
        if (!total) return;

        const INFO = 173;    // colonna con nome e risorse della città
        const COL = 41;      // larghezza originale di un'unità
        const BUTTONS = 44;  // pulsanti a destra di ogni riga
        const avail = list.clientWidth - INFO - BUTTONS;
        const count = Math.min(total, Math.floor(avail / COL));
        if (count < 1) return;

        const colW = Math.floor(avail / count);
        const unitsW = count * colW;
        const pages = Math.ceil(total / count);
        const page = Math.min(pages - 1, parseInt(root.dataset.gpUnitPage || '0', 10));
        root.dataset.gpUnitPage = String(page);
        const start = Math.min(page * count, total - count);

        const layoutTab = tab => {
            setCultureStyles(tab, { 'display': 'flex', 'align-items': 'flex-start', 'width': `${unitsW}px` });
            let idx = 0;
            tab.querySelectorAll(':scope > .js-page').forEach(unitPage => {
                let shown = 0;
                unitPage.querySelectorAll(':scope > table > tbody > tr > td').forEach(cell => {
                    const visible = idx >= start && idx < start + count;
                    idx++;
                    if (visible) shown++;

                    // L'ultima cella di ogni pagina non ha il bordo: lo copia da quella accanto
                    const previous = cell.previousElementSibling;
                    if (!cell.nextElementSibling && previous && cell.dataset.gpCultureStyle === undefined &&
                        parseFloat(getComputedStyle(cell).borderRightWidth) === 0) {
                        setCultureStyles(cell, { 'border-right': getComputedStyle(previous).borderRight });
                    }

                    setCultureStyles(cell, {
                        'display': visible ? 'flex' : 'none',
                        'flex-direction': 'column',
                        // L'intestazione resta allineata in alto, le righe delle città al centro
                        'justify-content': tab === header ? 'flex-start' : 'center',
                        'flex': `0 0 ${colW}px`,
                        'width': `${colW}px`,
                        'min-width': '0',
                        'padding-left': '0',
                        'padding-right': '0',
                        'box-sizing': 'border-box'
                    });
                });
                // Tabella resa come riga flessibile, così ogni colonna è larga esattamente colW
                unitPage.querySelectorAll(':scope > table, :scope > table > tbody').forEach(el => {
                    setCultureStyles(el, { 'display': 'block', 'width': `${shown * colW}px` });
                });
                unitPage.querySelectorAll(':scope > table > tbody > tr').forEach(el => {
                    setCultureStyles(el, { 'display': 'flex', 'width': `${shown * colW}px` });
                });
                setCultureStyles(unitPage, { 'display': shown ? 'block' : 'none', 'flex': '0 0 auto', 'width': `${shown * colW}px` });
            });

            // Pulsanti "svuota" e "recluta" subito dopo l'ultima colonna
            tab.querySelectorAll(':scope > .town_buttons, :scope > #btn_general_clear_textboxes').forEach(el => {
                if (getComputedStyle(el).position === 'absolute') {
                    setCultureStyles(el, { 'left': `${unitsW + 7}px`, 'right': 'auto' });
                }
            });
        };

        layoutTab(header);

        list.querySelectorAll(':scope > .helper_row').forEach(row => {
            const tab = row.querySelector('.tab_recruit_unit_types');
            if (!tab) return;
            setCultureStyles(row, { 'width': '100%' });
            row.querySelectorAll(':scope > table').forEach(el => {
                setCultureStyles(el, { 'width': `${INFO + unitsW}px` });
            });
            row.querySelectorAll('.cell_units_info, .table_recruit_units').forEach(el => {
                setCultureStyles(el, { 'width': `${unitsW}px` });
            });
            layoutTab(tab);
        });

        const nav = root.querySelector('#switch_units_wrapper');
        if (!nav) return;
        setCultureStyles(nav, { 'display': pages > 1 ? 'block' : 'none', 'left': `${INFO + unitsW + 2}px` });

        nav.querySelectorAll('.button_new').forEach(button => {
            const step = button.classList.contains('prev') ? -1 : 1;
            button.dataset.gpPaging = 'true';
            button.classList.toggle('disabled', step < 0 ? page === 0 : page === pages - 1);
            if (button.dataset.gpBound) return;
            button.dataset.gpBound = 'true';
            button.addEventListener('click', e => {
                if (!button.dataset.gpPaging) return;
                e.preventDefault();
                e.stopImmediatePropagation();
                const current = parseInt(root.dataset.gpUnitPage || '0', 10);
                root.dataset.gpUnitPage = String(Math.max(0, current + step));
                applyRecruitFix(dialog);
            }, true);
        });
    }

    // Carica tutte le città. Il gioco aggiunge il blocco successivo (20 città) solo quando
    // vede uno scorrimento VERSO IL BASSO che arriva in fondo: ogni volta si risale e si riscende
    async function loadAllTownPages(list) {
        const info = Object.values(window.es_data || {}).find(d => d.elem_id === list.id);
        const total = info ? info.last_element - info.first_element : 0;
        const countRows = () => list.querySelectorAll(':scope > li').length;
        if (list.dataset.gpLoading || countRows() >= total || list.dataset.gpFailedAt === String(countRows())) return;

        list.dataset.gpLoading = 'true';
        const wait = ms => new Promise(r => setTimeout(r, ms));
        const scrollToPosition = top => {
            list.scrollTop = top;
            list.dispatchEvent(new Event('scroll'));
        };

        try {
            let failures = 0;
            while (countRows() < total && failures < 3 && list.isConnected) {
                const before = countRows();
                scrollToPosition(Math.max(0, list.scrollHeight - list.clientHeight - 300));
                await wait(100);
                scrollToPosition(list.scrollHeight);

                // Attende la risposta del server (al massimo 5 secondi)
                for (let i = 0; i < 25 && countRows() === before; i++) await wait(200);
                failures = countRows() === before ? failures + 1 : 0;
                await wait(300);
            }
            if (countRows() < total) list.dataset.gpFailedAt = String(countRows());
            list.scrollTop = 0;
        } finally {
            delete list.dataset.gpLoading;
        }
    }

    // 9. Città: tabella a tutta finestra, righe più grandi, tutte le unità e tutte le città
    function applyTownsOverviewFix(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return false;

        const box = contentBox.querySelector('#townsoverview #place_defense');
        const list = contentBox.querySelector('#townsoverview_table_wrapper #table_scroll_content');
        if (!box || !list) return false;

        const bottom = stretchToBottom(dialog, contentBox, box);
        contentBox.style.setProperty('overflow-x', 'hidden', 'important');

        const header = box.querySelector('.game_border > ul.game_list');
        const firstUnits = list.querySelector('.units_div');
        const unitCount = firstUnits ? firstUnits.querySelectorAll(':scope > [data-type]').length : 31;
        const unitsW = unitCount * 26 + 4;

        // Ingrandimento: quanto basta a riempire la larghezza (565px sono le colonne fisse)
        const zoom = Math.min(1.35, Math.max(1, box.clientWidth / (565 + unitsW + 20)));
        if (header) setCultureStyles(header, { 'zoom': zoom.toFixed(3) });

        box.querySelectorAll('.units_div').forEach(el => {
            setCultureStyles(el, { 'width': `${unitsW}px` });
            const hide = el.parentElement;
            setCultureStyles(hide, { 'width': `${unitsW}px` });
            setCultureStyles(hide.parentElement, { 'width': `${unitsW}px` });
        });

        // La freccia delle unità non serve: sono tutte visibili
        const arrow = box.querySelector('#units_show');
        if (arrow) setCultureStyles(arrow, { 'display': 'none' });

        const footer = box.querySelector('.game_list_footer');
        const footerH = footer ? footer.getBoundingClientRect().height : 30;
        const visibleH = Math.max(150, bottom - list.getBoundingClientRect().top - footerH - 6);
        const listH = Math.floor(visibleH / zoom);

        // I contenitori dell'elenco hanno un'altezza fissa che lo taglierebbe a metà
        const tableWrapper = list.parentElement;
        setCultureStyles(tableWrapper.parentElement, { 'height': 'auto', 'max-height': 'none' });
        setCultureStyles(tableWrapper, { 'height': `${Math.floor(visibleH)}px`, 'max-height': 'none' });
        setCultureStyles(list, {
            'zoom': zoom.toFixed(3),
            'width': 'auto',
            'max-width': 'none',
            'height': `${listH}px`,
            'max-height': `${listH}px`,
            'overflow-y': 'auto',
            'overflow-x': 'hidden'
        });
        list.querySelectorAll(':scope > li').forEach(row => {
            setCultureStyles(row, { 'width': 'auto', 'padding-top': '5px', 'padding-bottom': '5px' });
        });

        revealHiddenTowns(list);
        loadAllTownPages(list);

        return true;
    }

    // 10. Gruppi di città: margine a sinistra, liste larghe a più colonne, filtri in fondo
    function applyTownGroupsFix(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return false;

        const header = contentBox.querySelector('#town_group_list_header');
        const wrapper = contentBox.querySelector('#town_group_overview_wrapper');
        const sortArea = contentBox.querySelector('#sort_option_area');
        if (!header || !wrapper || !sortArea) return false;

        const bottom = stretchToBottom(dialog, contentBox, wrapper.parentElement);
        contentBox.style.setProperty('overflow-x', 'hidden', 'important');

        [header, wrapper, sortArea].forEach(el => {
            setCultureStyles(el, { 'width': '100%', 'max-width': 'none' });
        });

        const MARGIN = 12;   // distacco dal bordo sinistro
        const GROUPS = 269;  // larghezza dell'elenco gruppi
        const GAP = 16;
        const wrapperH = Math.max(250, Math.floor(bottom - wrapper.getBoundingClientRect().top - 38));
        setCultureStyles(wrapper, { 'height': `${wrapperH}px` });

        const listLeft = MARGIN + GROUPS + GAP;
        const listW = Math.max(240, Math.floor((wrapper.clientWidth - listLeft - 2 * GAP) / 2));
        const columns = [
            { selector: '.town_group_col1', left: MARGIN, width: GROUPS },
            { selector: '.town_group_col2', left: listLeft, width: listW },
            { selector: '.town_group_col3', left: listLeft + listW + GAP, width: listW }
        ];

        // Intestazioni, liste e filtri usano le stesse tre colonne
        columns.forEach(column => {
            [header, wrapper, sortArea].forEach(area => {
                const el = area.querySelector(`:scope > ${column.selector}`);
                if (el) setCultureStyles(el, { 'left': `${column.left}px`, 'width': `${column.width}px` });
            });
        });

        // Le cornici del gioco sono immagini larghe 240px: al loro posto bordi che si allargano
        header.querySelectorAll(':scope > .town_group_col2, :scope > .town_group_col3').forEach(title => {
            setCultureStyles(title, {
                'background': '#f3d99a',
                'border': '2px solid #a8864a',
                'border-radius': '3px',
                'box-sizing': 'border-box'
            });
        });

        const listH = wrapperH - 9;
        wrapper.querySelectorAll(':scope > .group_list_scroll_border').forEach(border => {
            setCultureStyles(border, {
                'height': `${listH}px`,
                'background': 'transparent',
                'border': '2px solid #a8864a',
                'border-radius': '3px',
                'box-sizing': 'border-box'
            });

            const scroller = border.firstElementChild;
            if (!scroller) return;
            setCultureStyles(scroller, {
                'left': '0',
                'margin': '0',
                'width': `${listW - 4}px`,
                'height': `${listH - 4}px`,
                'max-height': `${listH - 4}px`,
                'background': 'transparent'
            });

            const list = scroller.querySelector(':scope > ul');
            if (!list) return;
            setCultureStyles(list, {
                'display': 'grid',
                'grid-template-columns': 'repeat(auto-fill, 184px)', // larghezza di una scheda
                'justify-content': 'space-evenly',
                'align-content': 'start',
                'width': 'auto',
                'margin': '0',
                'padding': '4px 0',
                'background': 'transparent'
            });
            list.querySelectorAll(':scope > li.town_item').forEach(item => {
                setCultureStyles(item, { 'margin': '0', 'float': 'none' });
            });
            revealHiddenTowns(list);
        });

        return true;
    }

    // 11. Messaggi e Messaggi di gruppo: l'elenco riempie la finestra, barra e pulsanti restano in fondo
    function applyMessagesFix(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return false;

        const list = contentBox.querySelector('#message_list, #massmail_list');
        const box = list && list.closest('.game_inner_box');
        if (!box) return false;

        const bottom = stretchToBottom(dialog, contentBox, box.parentElement);
        contentBox.style.setProperty('overflow-x', 'hidden', 'important');

        // 34px sotto il riquadro per i pulsanti "Cancella", "Segna come letto", ecc.
        const boxH = Math.max(200, Math.floor(bottom - box.getBoundingClientRect().top - 34));
        setCultureStyles(box, { 'width': '100%', 'height': `${boxH}px`, 'box-sizing': 'border-box' });

        const frame = box.querySelector('.game_border');
        if (!frame) return true;
        setCultureStyles(frame, { 'height': `${boxH}px`, 'box-sizing': 'border-box' });

        const footer = frame.querySelector('.game_list_footer');
        if (footer) setCultureStyles(footer, { 'top': 'auto', 'bottom': '0' });
        const listBottom = footer
            ? footer.getBoundingClientRect().top
            : frame.getBoundingClientRect().bottom;

        const folder = frame.querySelector('#folder_container');
        if (folder) {
            setCultureStyles(folder, { 'height': `${Math.floor(listBottom - folder.getBoundingClientRect().top)}px` });
        }

        const listH = Math.max(100, Math.floor(listBottom - list.getBoundingClientRect().top - 2));
        setCultureStyles(list, { 'height': `${listH}px`, 'max-height': `${listH}px`, 'overflow-y': 'auto' });

        return true;
    }

    // 12. Classifica: l'elenco arriva fino in fondo alla finestra
    function applyRankingFix(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return false;

        const wrapper = contentBox.querySelector('#ranking_table_wrapper');
        const body = wrapper && wrapper.closest('.ranking_table_body');
        if (!body) return false;

        const bottom = stretchToBottom(dialog, contentBox, body);
        contentBox.style.setProperty('overflow-x', 'hidden', 'important');
        setCultureStyles(body, { 'overflow': 'hidden' });
        const search = body.querySelector('#ranking_search');
        if (search) setCultureStyles(search, { 'margin-right': '10px' });

        const height = Math.max(150, Math.floor(bottom - wrapper.getBoundingClientRect().top - 4));
        setCultureStyles(wrapper, { 'height': `${height}px`, 'max-height': `${height}px`, 'overflow-y': 'auto', 'overflow-x': 'hidden' });

        return true;
    }

    // Schede nella barra del titolo: se ci stanno tutte spariscono le frecce, altrimenti se ne vedono il più possibile
    function applyTitleTabs(dialog) {
        const titlebar = dialog.querySelector(':scope > .ui-dialog-titlebar');
        const menu = titlebar && titlebar.querySelector('.menu_wrapper');
        const list = menu && menu.querySelector('.menu_inner');
        if (!list) return;

        const arrows = Array.from(titlebar.querySelectorAll(':scope > a.prev, :scope > a.next'));
        // Senza frecce le schede ci stavano già: non tocca niente
        if (!arrows.length && !menu.dataset.gpTabs) return;

        const tabs = Array.from(list.children);
        const tabsWidth = Math.ceil(tabs.reduce((sum, li) => sum + li.getBoundingClientRect().width, 0)) + 2;
        if (tabsWidth <= 2) return;

        if (!menu.dataset.gpTabs) {
            menu.dataset.gpTabs = 'true';
            menu.dataset.gpHadScroll = menu.classList.contains('menu_wrapper_scroll') ? 'true' : '';
        }

        const title = titlebar.querySelector('.ui-dialog-title');
        let left = titlebar.getBoundingClientRect().left + 16;
        if (title) {
            setCultureStyles(title, { 'max-width': `${title.scrollWidth + 4}px` });
            left = title.getBoundingClientRect().left + title.scrollWidth + 4;
        }
        // Spazio a destra: solo i pulsanti della finestra (riduci e chiudi), non le frecce
        const buttons = Array.from(titlebar.querySelectorAll('.ui-dialog-titlebar-minimize, .ui-dialog-titlebar-close'))
            .map(el => el.getBoundingClientRect())
            .filter(r => r.width > 0);
        const right = buttons.length
            ? Math.min(...buttons.map(r => r.left))
            : titlebar.getBoundingClientRect().right - 16;

        const available = Math.floor(right - left - 12);
        if (available < 100) return;
        const allFit = tabsWidth <= available;

        // Insieme alle frecce spariscono le due sfumature ai lati della fascia
        const fades = titlebar.querySelectorAll('.fade_left, .fade_right');
        [...arrows, ...fades].forEach(arrow => {
            if (allFit) {
                setCultureStyles(arrow, { 'display': 'none' });
            } else if (arrow.dataset.gpCultureStyle !== undefined) {
                arrow.setAttribute('style', arrow.dataset.gpCultureStyle);
            }
        });

        if (allFit) {
            menu.classList.remove('menu_wrapper_scroll');
            menu.classList.add('gp-tabs-all');
            setCultureStyles(menu, { 'width': `${tabsWidth}px`, 'margin-right': '0px', 'position': 'relative', 'left': '0px', 'z-index': '100' });
            setCultureStyles(list, { 'width': `${tabsWidth}px`, 'left': 'auto', 'right': '0' });

            // Al centro della finestra, senza finire sopra il titolo o i pulsanti
            const bar = dialog.getBoundingClientRect();
            const centered = bar.left + (bar.width - tabsWidth) / 2;
            const target = Math.max(left + 6, Math.min(centered, right - 6 - tabsWidth));
            // Spostamento relativo: funziona da qualunque punto parta la fascia
            const shift = Math.round(target - menu.getBoundingClientRect().left);
            setCultureStyles(menu, { 'left': `${shift}px` });
        } else {
            menu.classList.remove('gp-tabs-all');
            setCultureStyles(menu, { 'margin-right': '0px', 'left': '0px' });
            const arrowsW = arrows.reduce((sum, a) => sum + a.getBoundingClientRect().width, 0);
            setCultureStyles(menu, { 'width': `${Math.floor(available - arrowsW)}px` });
        }
    }

    function restoreCustomOverrides(dialog) {
        dialog.querySelectorAll('.menu_wrapper').forEach(el => {
            if (el.dataset.gpHadScroll) el.classList.add('menu_wrapper_scroll');
            el.classList.remove('gp-tabs-all');
            delete el.dataset.gpHadScroll;
            delete el.dataset.gpTabs;
        });

        dialog.querySelectorAll('[data-gp-culture-style]').forEach(el => {
            el.setAttribute('style', el.dataset.gpCultureStyle);
            delete el.dataset.gpCultureStyle;
        });

        dialog.querySelectorAll('[data-gp-paging]').forEach(el => { el.dataset.gpPaging = ''; });

        // Reclutamento torna alla prima pagina di unità, come la gestisce il gioco
        dialog.querySelectorAll('#switch_units_wrapper .button_new').forEach(button => {
            button.classList.toggle('disabled', button.classList.contains('prev'));
        });

        // Restituisce al gioco la gestione delle città nascoste
        dialog.querySelectorAll('#culture_overview_towns, #building_overview, #unit_overview_town_list, #gods_overview_towns, #hides_overview_towns, #table_scroll_content, #town_group_active_towns, #town_group_all_towns').forEach(list => {
            if (!cultureObservers.has(list)) return;
            cultureObservers.get(list).disconnect();
            cultureObservers.delete(list);
            list.dispatchEvent(new Event('scroll', { bubbles: true }));
        });
    }

    function findScrollableContainers(dialog) {
        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (!contentBox) return [];

        const candidates = new Set();

        contentBox.querySelectorAll('.jspContainer, .scroll_content, #forum .thread_list, #forum .post_list, #forum_threads, #forum_posts').forEach(el => {
            candidates.add(el);
        });

        contentBox.querySelectorAll('div, ul, tbody').forEach(el => {
            if (el.id === 'overviews_content' || el.id === 'forum' || el.id === 'culture_overview_wrapper' || el.id === 'culture_overview_towns' || el.classList.contains('gpwindow_content')) return;
            if (el.classList.contains('game_list_footer') || el.classList.contains('overview_header')) return;

            const style = window.getComputedStyle(el);
            const inlineH = el.style.height;
            const rect = el.getBoundingClientRect();

            const hasScrollOverflow = (style.overflowY === 'auto' || style.overflowY === 'scroll');
            const hasFixedListHeight = inlineH && inlineH.endsWith('px') && parseFloat(inlineH) >= 150;

            if ((hasScrollOverflow || hasFixedListHeight) && rect.height >= 150) {
                candidates.add(el);
            }
        });

        return Array.from(candidates);
    }

    function captureBaseHeights(dialog) {
        const targets = findScrollableContainers(dialog);
        targets.forEach(el => {
            if (!el.dataset.baseHeight) {
                const h = el.getBoundingClientRect().height;
                if (h >= 150) {
                    el.dataset.baseHeight = Math.round(h);
                }
            }
        });
    }

    function normalizeDialogPosition(dialog) {
        const rect = dialog.getBoundingClientRect();
        dialog.style.setProperty('left', `${Math.max(4, Math.round(rect.left))}px`, 'important');
        dialog.style.setProperty('top', `${Math.max(4, Math.round(rect.top))}px`, 'important');
        dialog.style.setProperty('margin-left', '0px', 'important');
        dialog.style.setProperty('margin-top', '0px', 'important');
        dialog.style.setProperty('transform', 'none', 'important');
    }

    function applyDeltaLayout(dialog, deltaW, deltaH) {
        if (isUpdating) return;
        isUpdating = true;

        try {
            if (deltaW <= 0 && deltaH <= 0 && !dialog.classList.contains('gp-custom-resized')) {
                return;
            }

            captureBaseHeights(dialog);

            if (!dialog.classList.contains('gp-custom-resized')) {
                normalizeDialogPosition(dialog);
            }

            dialog.classList.add('gp-custom-resized');

            const baseDialogH = parseFloat(dialog.dataset.baseDialogHeight) || dialog.getBoundingClientRect().height;
            const currentDialogH = baseDialogH + deltaH;
            const headerOffset = parseFloat(dialog.dataset.headerOffset) || 32;
            const bodyHeight = Math.max(150, currentDialogH - headerOffset);
            const innerAvailableHeight = Math.max(130, bodyHeight - 24);

            const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
            if (contentBox) {
                contentBox.style.setProperty('width', '100%', 'important');
                contentBox.style.setProperty('height', `${bodyHeight}px`, 'important');
            }

            const rootWrapper = dialog.querySelector('#overviews_content, .overview_container, #forum');
            if (rootWrapper) {
                rootWrapper.style.setProperty('height', `${innerAvailableHeight}px`, 'important');
            }

            const isTrade = applyTradeGeometricFix(dialog);
            const isCulture = !isTrade && applyCultureGeometricFix(dialog);
            const isBuildings = applyBuildingsFix(dialog);
            const isOuterTroops = applyOuterTroopsFix(dialog);
            const isUnitsOverview = applyUnitsOverviewFix(dialog);
            const isGods = applyGodsFix(dialog);
            const isHides = applyHidesFix(dialog);
            const isRecruit = applyRecruitFix(dialog);
            const isTowns = applyTownsOverviewFix(dialog);
            const isGroups = applyTownGroupsFix(dialog);
            const isMessages = applyMessagesFix(dialog);
            const isRanking = applyRankingFix(dialog);
            applyTitleTabs(dialog);

            if (!isTrade && !isCulture && !isBuildings && !isOuterTroops && !isUnitsOverview && !isGods && !isHides && !isRecruit && !isTowns && !isGroups && !isMessages && !isRanking) {
                const scrollTargets = dialog.querySelectorAll('[data-base-height]');
                const effectiveDeltaH = deltaH - 24;

                scrollTargets.forEach(el => {
                    if (el.parentElement && el.parentElement.closest('[data-base-height]')) return;

                    const baseH = parseFloat(el.dataset.baseHeight);
                    if (baseH && baseH >= 150) {
                        const newH = Math.max(140, baseH + effectiveDeltaH);
                        el.style.setProperty('height', `${newH}px`, 'important');
                        el.style.setProperty('max-height', `${newH}px`, 'important');

                        if (el.classList.contains('jspContainer') && el.parentElement) {
                            el.parentElement.style.setProperty('height', `${newH}px`, 'important');
                            el.parentElement.style.setProperty('max-height', `${newH}px`, 'important');
                        }
                    }
                });
            }

            if (typeof window.$ !== 'undefined') {
                window.$(dialog).find('.jspContainer').each(function() {
                    const parent = window.$(this).parent();
                    const api = parent.data('jsp');
                    if (api && typeof api.reinitialise === 'function') {
                        api.reinitialise();
                    }
                });
            }
        } finally {
            isUpdating = false;
        }
    }

    function resetToStandard(dialog) {
        isUpdating = true;
        try {
            const rect = dialog.getBoundingClientRect();
            const curVisualLeft = Math.max(4, Math.round(rect.left));
            const curVisualTop = Math.max(4, Math.round(rect.top));

            dialog.classList.remove('gp-custom-resized');
            delete dialog.dataset.customDeltaW;
            delete dialog.dataset.customDeltaH;
            delete dialog.dataset.isMaximized;
            delete dialog.dataset.prevRect;

            restoreCustomOverrides(dialog);

            if (dialog.dataset.stdDialogStyle !== undefined) {
                dialog.setAttribute('style', dialog.dataset.stdDialogStyle);
                dialog.style.left = `${curVisualLeft}px`;
                dialog.style.top = `${curVisualTop}px`;
                dialog.style.marginLeft = '0px';
                dialog.style.marginTop = '0px';
            } else {
                dialog.style.removeProperty('width');
                dialog.style.removeProperty('height');
            }

            const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
            if (contentBox) {
                if (dialog.dataset.stdContentStyle !== undefined) {
                    contentBox.setAttribute('style', dialog.dataset.stdContentStyle);
                } else {
                    contentBox.style.removeProperty('width');
                    contentBox.style.removeProperty('height');
                    contentBox.style.removeProperty('padding-bottom');
                }
            }

            dialog.querySelectorAll('[data-base-height]').forEach(el => {
                delete el.dataset.baseHeight;
                el.style.removeProperty('height');
                el.style.removeProperty('max-height');
                if (el.classList.contains('jspContainer') && el.parentElement) {
                    el.parentElement.style.removeProperty('height');
                    el.parentElement.style.removeProperty('max-height');
                }
            });

            dialog.querySelectorAll('#overviews_content, .overview_container, #forum').forEach(el => {
                el.style.removeProperty('width');
                el.style.removeProperty('height');
                el.style.removeProperty('max-height');
                el.style.removeProperty('position');
            });

            dialog.querySelectorAll('*').forEach(el => {
                if (el.style.position === 'absolute' && (el.style.bottom === '4px' || el.style.bottom === '2px' || el.style.bottom === '0px')) {
                    el.style.removeProperty('position');
                    el.style.removeProperty('left');
                    el.style.removeProperty('right');
                    el.style.removeProperty('bottom');
                    el.style.removeProperty('width');
                    el.style.removeProperty('top');
                }
            });

            if (typeof window.$ !== 'undefined') {
                window.$(dialog).find('.jspContainer').each(function() {
                    const api = window.$(this).parent().data('jsp');
                    if (api && typeof api.reinitialise === 'function') {
                        api.reinitialise();
                    }
                });
            }
        } finally {
            isUpdating = false;
            window.dispatchEvent(new Event('resize'));
        }
    }

    function toggleMaximize(dialog) {
        const baseW = parseFloat(dialog.dataset.baseDialogWidth);
        const baseH = parseFloat(dialog.dataset.baseDialogHeight);

        if (dialog.dataset.isMaximized === 'true' && dialog.dataset.prevRect) {
            const prev = JSON.parse(dialog.dataset.prevRect);
            delete dialog.dataset.isMaximized;
            delete dialog.dataset.prevRect;

            const deltaW = Math.round(prev.width - baseW);
            const deltaH = Math.round(prev.height - baseH);

            if (Math.abs(deltaW) <= 4 && Math.abs(deltaH) <= 4) {
                resetToStandard(dialog);
                dialog.style.left = `${Math.max(4, prev.left)}px`;
                dialog.style.top = `${Math.max(4, prev.top)}px`;
            } else {
                dialog.dataset.customDeltaW = deltaW;
                dialog.dataset.customDeltaH = deltaH;
                dialog.style.setProperty('left', `${Math.max(4, prev.left)}px`, 'important');
                dialog.style.setProperty('top', `${Math.max(4, prev.top)}px`, 'important');
                dialog.style.setProperty('margin-left', '0px', 'important');
                dialog.style.setProperty('margin-top', '0px', 'important');
                dialog.style.setProperty('width', `${prev.width}px`, 'important');
                dialog.style.setProperty('height', `${prev.height}px`, 'important');
                applyDeltaLayout(dialog, deltaW, deltaH);
            }

            window.dispatchEvent(new Event('resize'));
            return;
        }

        captureBaseHeights(dialog);

        const rect = dialog.getBoundingClientRect();
        dialog.dataset.prevRect = JSON.stringify({
            left: Math.max(4, Math.round(rect.left)),
            top: Math.max(4, Math.round(rect.top)),
            width: Math.round(rect.width),
            height: Math.round(rect.height)
        });
        dialog.dataset.isMaximized = 'true';

        const targetW = Math.floor(window.innerWidth * 0.94);
        const targetH = Math.floor(window.innerHeight * 0.90);

        const deltaW = targetW - baseW;
        const deltaH = targetH - baseH;

        dialog.dataset.customDeltaW = deltaW;
        dialog.dataset.customDeltaH = deltaH;

        dialog.style.setProperty('left', `${Math.floor(window.innerWidth * 0.03)}px`, 'important');
        dialog.style.setProperty('top', `${Math.floor(window.innerHeight * 0.05)}px`, 'important');
        dialog.style.setProperty('margin-left', '0px', 'important');
        dialog.style.setProperty('margin-top', '0px', 'important');
        dialog.style.setProperty('transform', 'none', 'important');
        dialog.style.setProperty('width', `${targetW}px`, 'important');
        dialog.style.setProperty('height', `${targetH}px`, 'important');

        applyDeltaLayout(dialog, deltaW, deltaH);
        window.dispatchEvent(new Event('resize'));
    }

    function attachResizer(dialog) {
        if (!dialog) return;

        if (dialog.parentElement && dialog.parentElement.closest('.gpwindow_frame, .ui-dialog')) return;
        if (dialog.dataset.universalResizerAttached || dialog.querySelector('.custom-gp-controls')) return;

        if (dialog.classList.contains('gpwindow_tooltip') || dialog.id === 'tooltip') return;
        const rect = dialog.getBoundingClientRect();
        if (rect.width < 240 || rect.height < 140) return;

        dialog.dataset.universalResizerAttached = 'true';
        dialog.dataset.baseDialogWidth = Math.round(rect.width);
        dialog.dataset.baseDialogHeight = Math.round(rect.height);
        dialog.dataset.stdDialogStyle = dialog.getAttribute('style') || '';

        const contentBox = dialog.querySelector('.gpwindow_content, .ui-dialog-content');
        if (contentBox) {
            dialog.dataset.stdContentStyle = contentBox.getAttribute('style') || '';
            const cRect = contentBox.getBoundingClientRect();
            const offset = Math.max(24, Math.round(rect.height - cRect.height));
            dialog.dataset.headerOffset = offset;
        }

        captureBaseHeights(dialog);

        const controls = document.createElement('div');
        controls.className = 'custom-gp-controls';

        const maxBtn = document.createElement('div');
        maxBtn.className = 'custom-gp-btn';
        maxBtn.textContent = '⤢';
        maxBtn.title = 'Espandi al massimo / Torna alle dimensioni precedenti';
        maxBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleMaximize(dialog);
        });

        const resetBtn = document.createElement('div');
        resetBtn.className = 'custom-gp-btn';
        resetBtn.textContent = '↺';
        resetBtn.title = 'Ripristina dimensioni standard del gioco';
        resetBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            resetToStandard(dialog);
        });

        const handle = document.createElement('div');
        handle.className = 'custom-gp-resizer';
        handle.title = 'Trascina per ridimensionare la finestra';

        controls.appendChild(maxBtn);
        controls.appendChild(resetBtn);
        controls.appendChild(handle);
        dialog.appendChild(controls);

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
            captureBaseHeights(dialog);
            document.body.style.cursor = 'nwse-resize';
        });

        document.addEventListener('mousemove', (e) => {
            if (!isResizing) return;
            const baseW = parseFloat(dialog.dataset.baseDialogWidth) || 320;
            const baseH = parseFloat(dialog.dataset.baseDialogHeight) || 200;

            const minW = Math.max(260, Math.round(baseW * 0.75));
            const minH = Math.max(160, Math.round(baseH * 0.75));
            const maxW = Math.floor(window.innerWidth * 0.96);
            const maxH = Math.floor(window.innerHeight * 0.94);

            const newWidth = Math.min(maxW, Math.max(minW, startWidth + (e.clientX - startX)));
            const newHeight = Math.min(maxH, Math.max(minH, startHeight + (e.clientY - startY)));

            const deltaW = newWidth - baseW;
            const deltaH = newHeight - baseH;

            dialog.dataset.customDeltaW = deltaW;
            dialog.dataset.customDeltaH = deltaH;
            delete dialog.dataset.isMaximized;
            delete dialog.dataset.prevRect;

            dialog.style.setProperty('width', `${newWidth}px`, 'important');
            dialog.style.setProperty('height', `${newHeight}px`, 'important');
            applyDeltaLayout(dialog, deltaW, deltaH);
        });

        document.addEventListener('mouseup', () => {
            if (!isResizing) return;
            isResizing = false;
            document.body.style.cursor = '';

            const deltaW = parseFloat(dialog.dataset.customDeltaW) || 0;
            const deltaH = parseFloat(dialog.dataset.customDeltaH) || 0;
            applyDeltaLayout(dialog, deltaW, deltaH);
            window.dispatchEvent(new Event('resize'));
        });
    }

    // Classifica: arrivando in fondo aggiunge le righe successive (anche nella finestra standard)
    const rankingRank = row => parseInt(row.cells[0]?.textContent, 10);

    function removeDuplicateRanks(tbody) {
        const seen = new Set();
        Array.from(tbody.rows).forEach(row => {
            const rank = rankingRank(row);
            if (Number.isNaN(rank)) return;
            if (seen.has(rank)) row.remove();
            else seen.add(rank);
        });
    }

    function loadMoreRanking(dialog, wrapper) {
        if (wrapper.dataset.gpLoadingRank) return;
        if (wrapper.scrollTop + wrapper.clientHeight < wrapper.scrollHeight - 80) return;

        const page = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
        const tbody = wrapper.querySelector('#ranking_inner');
        const windowId = dialog.querySelector('[id^="gpwnd_"]')?.id.replace('gpwnd_', '');
        const options = page.es_data && page.es_data[windowId];
        if (!tbody || !page.gpAjax || !options || options.insert_elem_id !== 'ranking_inner') return;

        const lastRow = tbody.rows[tbody.rows.length - 1];
        const lastRank = lastRow ? rankingRank(lastRow) : NaN;
        if (Number.isNaN(lastRank) || lastRank >= options.last_element) return;
        // Se la richiesta non ha aggiunto niente, non la ripete all'infinito
        const key = `${options.action}:${lastRank}`;
        if (wrapper.dataset.gpFailedRank === key) return;

        wrapper.dataset.gpLoadingRank = 'true';
        const release = () => { delete wrapper.dataset.gpLoadingRank; };
        const timeout = setTimeout(release, 8000);
        const request = Object.assign({}, options, { start_element: lastRank, refetch: 1 });

        page.gpAjax.ajaxGet(options.controller, options.action, request, false, response => {
            clearTimeout(timeout);
            release();
            // Nel frattempo l'utente può aver cambiato scheda o pagina
            if (!tbody.isConnected || tbody.rows[tbody.rows.length - 1] !== lastRow) return;

            const template = document.createElement('template');
            template.innerHTML = response.view || response.html || '';
            const rows = Array.from(template.content.querySelectorAll('tr'))
                .filter(row => rankingRank(row) > lastRank);
            if (!rows.length) {
                wrapper.dataset.gpFailedRank = key;
                return;
            }
            rows.forEach(row => tbody.appendChild(document.importNode(row, true)));
        });
    }

    function attachRankingScroll(dialog) {
        const wrapper = dialog.querySelector('#ranking_table_wrapper');
        if (!wrapper) return;

        const tbody = wrapper.querySelector('#ranking_inner');
        if (tbody) removeDuplicateRanks(tbody);

        if (!wrapper.dataset.gpRankingBound) {
            wrapper.dataset.gpRankingBound = 'true';
            wrapper.addEventListener('scroll', () => loadMoreRanking(dialog, wrapper));
        }
        // Finestra così alta che non c'è niente da scorrere: carica subito il seguito
        if (wrapper.clientHeight > 0 && wrapper.scrollHeight <= wrapper.clientHeight + 1) {
            loadMoreRanking(dialog, wrapper);
        }
    }

    function syncAllResizedWindows() {
        if (isUpdating) return;
        const windows = document.querySelectorAll('.gpwindow_frame, .ui-dialog');
        windows.forEach(dialog => {
            attachResizer(dialog);
            attachRankingScroll(dialog);

            if (dialog.dataset.universalResizerAttached && dialog.dataset.customDeltaH !== undefined) {
                const deltaW = parseFloat(dialog.dataset.customDeltaW) || 0;
                const deltaH = parseFloat(dialog.dataset.customDeltaH) || 0;
                if (deltaW !== 0 || deltaH !== 0) {
                    applyDeltaLayout(dialog, deltaW, deltaH);
                }
            }
        });
    }

    document.addEventListener('click', (e) => {
        if (e.target.closest('.tab_bar, .ui-tabs-anchor, .overview_tab')) {
            setTimeout(syncAllResizedWindows, 80);
            setTimeout(syncAllResizedWindows, 280);
        }
    });

    const observer = new MutationObserver((mutations) => {
        if (isUpdating) return;

        let hasNewNodes = false;
        for (const m of mutations) {
            if (m.addedNodes.length > 0) {
                hasNewNodes = true;
                break;
            }
        }
        if (!hasNewNodes) return;

        syncAllResizedWindows();
        setTimeout(syncAllResizedWindows, 120);
    });

    observer.observe(document.body, { childList: true, subtree: true });
})();
