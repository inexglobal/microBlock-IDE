let extensionList = [ ];
let projectFilePath = null;
let saveAsFlag = false;

const rememberRecentProject = filePath => {
    if (!isElectron || !filePath) return;

    let recentPaths = [];
    try {
        recentPaths = JSON.parse(localStorage.getItem("recentProjectPaths") || "[]");
        if (!Array.isArray(recentPaths)) recentPaths = [];
    } catch (error) {
        recentPaths = [];
    }
    recentPaths = [filePath, ...recentPaths.filter(item => item !== filePath)].slice(0, 8);
    localStorage.setItem("recentProjectPaths", JSON.stringify(recentPaths));
    if (typeof globalThis.refreshApplicationMenu === "function") {
        globalThis.refreshApplicationMenu();
    }
};

var blocklyWorkspace;

let blockCategoryUpdateId = 0;
const escapeToolboxAttribute = value => String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");

// Native directory traversal order differs across platforms. Load definitions
// before generators that decorate their XML, with a stable order within each.
const sortExtensionScripts = files => files.filter(file => /\.js$/i.test(file)).sort((left, right) => {
    const key = file => String(file).replace(/\\/g, "/");
    const generatorRank = file => /(^|\/)generators?([/_.-]|$)/i.test(key(file)) ? 1 : 0;
    const rank = generatorRank(left) - generatorRank(right);
    if (rank) return rank;
    return key(left) < key(right) ? -1 : key(left) > key(right) ? 1 : 0;
});

const isExtensionCategory = extension => extension && typeof extension.name === "string"
    && (Array.isArray(extension.blocks) || typeof extension.blocks === "string"
        || typeof extension.blocks === "function");

let updateBlockCategory = async () => {
    const updateId = ++blockCategoryUpdateId;

    var categoryIconList = [];
    let toolboxTextXML = `<xml xmlns="https://developers.google.com/blockly/xml">`;

    const board = boards.find(board => board?.id === boardId);
    const level = board?.level?.find(level => level.name === levelName);
    const toolboxTree = level?.blocks || blocksTree;
    const commonCategoryBlocks = {
        Control: ["controls_flow_statements"],
        Operators: ["logic_boolean"]
    };
    // blockTree
    for (let category of toolboxTree) {
        toolboxTextXML += `<category name="${escapeToolboxAttribute(category.name)}" colour="${escapeToolboxAttribute(category.color)}"${typeof category.blocks === "string" ? ` custom="${escapeToolboxAttribute(category.blocks)}"` : ''}>`;
        if (typeof category.blocks === "object") {
            for (let block of category.blocks) {
                if (typeof block === "object") {
                    toolboxTextXML += block.xml;
                } else {
                    if (typeof Blockly.Blocks[block] !== "undefined") {
                        if (typeof Blockly.Blocks[block].xml !== "undefined") {
                            toolboxTextXML += Blockly.Blocks[block].xml;
                        } else {
                            toolboxTextXML += `<block type="${block}"></block>`;
                        }
                    } else {
                        console.warn(block, "undefined, forget add blocks_xxx.js ?");
                    }
                }
            }
            // Board-specific toolboxes also expose the common control and logic blocks.
            for (const blockType of commonCategoryBlocks[category.name] || []) {
                const listed = category.blocks.some(block => block === blockType
                    || block?.xml?.includes(`type="${blockType}"`));
                if (!listed) {
                    toolboxTextXML += `<block type="${blockType}"></block>`;
                }
            }
        } else if (typeof category.blocks === "function") {
            let xmlList = category.blocks(blocklyWorkspace);
            for (let xml of xmlList) {
                toolboxTextXML += Blockly.Xml.domToText(xml);
            }
        }
        toolboxTextXML += `</category>`;
        categoryIconList.push(category.icon.startsWith("/") ? rootPath + category.icon : `${rootPath}/boards/${boardId}/${category.icon}`);
    }

    // Extenstion
    const extenstionTree = [];
    for (const { extension, icon } of await getInstalledExtensionRecords()) {
        if (!isExtensionCategory(extension)) continue;
        if (board?.isArduinoPlatform && !extension.supportArduinoPlatform) continue;
        extenstionTree.push(extension);
        categoryIconList.push(icon);
    }

    for (let category of extenstionTree) {
        toolboxTextXML += `<category name="${escapeToolboxAttribute(category.name)}" colour="${escapeToolboxAttribute(category.color)}"${typeof category.blocks === "string" ? ` custom="${escapeToolboxAttribute(category.blocks)}"` : ''}>`;
        const appendExtensionXML = xml => {
            try {
                if (xml && typeof xml === "object") xml = Blockly.Xml.domToText(xml);
                if (typeof xml !== "string") throw new Error("Expected toolbox XML text");
                // Validate each entry before joining: malformed XML must not
                // prevent the rest of this extension or other categories loading.
                // Blockly's textToDom falls back to HTML, which can silently
                // swallow following blocks into an unclosed malformed entry.
                const parsed = new DOMParser().parseFromString(
                    `<xml xmlns="https://developers.google.com/blockly/xml">${xml}</xml>`, "text/xml");
                if (parsed.getElementsByTagName("parsererror").length) throw new Error("Malformed toolbox XML");
                toolboxTextXML += xml;
            } catch (error) {
                console.warn(`Invalid toolbox entry in extension ${category.name}`, error);
            }
        };
        try {
            if (Array.isArray(category.blocks)) {
                for (let block of category.blocks) {
                    if (block && typeof block === "object") {
                        appendExtensionXML(block.xml);
                    } else {
                        if (typeof Blockly.Blocks[block] !== "undefined") {
                            if (typeof Blockly.Blocks[block].xml !== "undefined") {
                                appendExtensionXML(Blockly.Blocks[block].xml);
                            } else {
                                appendExtensionXML(`<block type="${escapeToolboxAttribute(block)}"></block>`);
                            }
                        } else {
                            console.warn(block, "undefined, forget add blocks_xxx.js ?");
                        }
                    }
                }
            } else if (typeof category.blocks === "function") {
                const xmlList = category.blocks(blocklyWorkspace);
                for (let xml of xmlList) appendExtensionXML(xml);
            }
        } catch (error) {
            console.warn(`Could not build toolbox category for extension ${category.name}`, error);
        }
        toolboxTextXML += `</category>`;
    }

    toolboxTextXML += `</xml>`;

    let toolboxXML = Blockly.utils.xml.textToDom(toolboxTextXML);
    const generator = board?.isArduinoPlatform ? Blockly.JavaScript : Blockly.Python;
    for (const element of toolboxXML.querySelectorAll("block, shadow")) {
        const type = element.getAttribute("type");
        if (!Blockly.Blocks[type] || !Blockly.hasBlockGenerator(generator, type)) {
            // A platform can filter out an entire section, e.g. Import on Arduino.
            const previous = element.previousElementSibling;
            const heading = previous?.localName === "sep" ? previous.previousElementSibling : previous;
            const next = element.nextElementSibling;
            if (heading?.localName === "label" && (!next || next.localName === "label")) {
                if (previous !== heading) previous.remove();
                heading.remove();
            }
            element.remove();
        }
    }

    // A slow metadata/icon read must not replace a more recent install/board update.
    if (updateId !== blockCategoryUpdateId) return;
    blockCategoryTooltips.update(toolboxXML);
    if (isEmbed) return;
    blocklyWorkspace.updateToolbox(toolboxXML);
    /* blocklyWorkspace.scrollbar.resize(); */

    for (const [index, item] of blocklyWorkspace.getToolbox().getToolboxItems().entries()) {
        const element = item.getDiv()?.querySelector("span.blocklyTreeIcon");
        if (!element) continue;
        const icon = document.createElement("img");
        icon.src = categoryIconList[index] || `${rootPath}/favicon.png`;
        icon.alt = "";
        element.appendChild(icon);
    }
};

Blockly.triggleResize = function(e) {
    // Code mode hides the whole section. Resizing a hidden workspace to 0x0
    // makes Blockly clamp the scroll position to the first block.
    const width = blocklyArea.offsetWidth;
    const height = blocklyArea.offsetHeight;
    if (!width || !height) return;

    // Compute the absolute coordinates and dimensions of blocklyArea.
    var element = blocklyArea;
    var x = 0;
    var y = 0;
    do {
        x += element.offsetLeft;
        y += element.offsetTop;
        element = element.offsetParent;
    } while (element);
    // Position blocklyDiv over blocklyArea.
    blocklyDiv.style.left = x + 'px';
    blocklyDiv.style.top = y + 'px';
    blocklyDiv.style.width = width + 'px';
    blocklyDiv.style.height = height + 'px';
    // Size category icons using the workspace left after the header and footer.
    blocklyDiv.style.setProperty('--blockly-workspace-height', height + 'px');
    Blockly.svgResize(blocklyWorkspace);
};

let embedOption = {
    id: "",
    width: 0,
    height: 0,
    blockOnly: 0,
    fit: 0
};

if (isEmbed) {
    $(".page").addClass("embed");
    $(".page > .main > footer").hide();
    $(".top-bar-button").hide();
    $(".blocklyToolboxDiv").hide();
    $(".embed-only").show();

    $("#embed-edit").click(() => {
        const editURL = new URL(window.location.href);
        editURL.searchParams.delete("embed");
        editURL.searchParams.delete("id");
        editURL.searchParams.delete("width");
        editURL.searchParams.delete("height");
        editURL.searchParams.delete("blockOnly");
        editURL.searchParams.delete("fit");
        window.open(editURL.toString(), "_blank");
    });

    let allParams = { };
    for (let p of pageParams) {
        allParams[p[0]] = ((v) => {
            if (v.indexOf("%") > 0) return v;
            return parseInt(v) || 0;
        })(p[1]);
    }
    embedOption = Object.assign(embedOption, allParams);

    if (embedOption.blockOnly == 1) {
        $(".page > .main > header").hide();
        // blocklyWorkspace.scrollbar.dispose();
        // blocklyWorkspace.zoomControls_.dispose();
        // blocklyWorkspace.zoomControls_.svgGroup_.remove();
    }

    // Blockly.triggleResize();
}

var blocklyArea = document.getElementById('blocklyArea');
var blocklyDiv = document.getElementById('blocklyDiv');

const blocklySoundSettingKey = "blocklySoundsEnabled";
let blocklySoundsEnabled = localStorage.getItem(blocklySoundSettingKey) !== "false";
const playBlocklySound = Blockly.WorkspaceAudio.prototype.play;

Blockly.WorkspaceAudio.prototype.play = function(name, volume) {
    if (blocklySoundsEnabled) {
        return playBlocklySound.call(this, name, volume);
    }
};

const updateSoundToggle = () => {
    const button = document.getElementById("toggle-sound");
    if (!button) return;

    const tooltip = blocklySoundsEnabled ? "Turn Sound Off" : "Turn Sound On";
    button.setAttribute("data-tippy-content", tooltip);
    button.setAttribute("aria-label", tooltip);
    button.setAttribute("aria-pressed", String(!blocklySoundsEnabled));
    button.querySelector("i").className = blocklySoundsEnabled ? "fas fa-volume-up" : "fas fa-volume-mute";

    if (button._tippy) {
        button._tippy.setContent(tooltip);
    }
};

$("#toggle-sound").click(() => {
    blocklySoundsEnabled = !blocklySoundsEnabled;
    localStorage.setItem(blocklySoundSettingKey, String(blocklySoundsEnabled));
    updateSoundToggle();
});

updateSoundToggle();

// Lay out the finished list so board blocks, extensions and live categories
// (Variables and Function) use the same spacing after Blockly resolves them.
class CategoryFlyout extends Blockly.VerticalFlyout {
    layout_(contents, gaps) {
        const toolbox = this.targetWorkspace.getToolbox();
        const category = toolbox?.getSelectedItem();
        // The trashcan also uses the workspace's vertical flyout plugin.
        if (!category || toolbox.getFlyout() !== this || !contents.length) {
            return super.layout_(contents, gaps);
        }

        const isHeading = item => item?.button?.isLabel();
        if (!isHeading(contents[0])) {
            const button = this.createButton({ kind: "label", text: category.getName() }, true);
            contents.unshift({ type: "button", button });
        }
        for (let i = 0; i < contents.length; i++) {
            gaps[i] = isHeading(contents[i]) ? 10 : isHeading(contents[i + 1]) ? 24 : 12;
        }
        super.layout_(contents, gaps);

        // Blockly creates the label SVG during layout and measures flyout width
        // afterwards. Match the first block in each section, skipping action buttons.
        const categoryColour = category.getClickTarget()?.style.backgroundColor;
        let accent = categoryColour;
        for (let i = contents.length - 1; i >= 0; i--) {
            const { block, button } = contents[i];
            if (block) accent = block.getColour();
            if (button?.isLabel()) {
                if (accent) button.svgGroup.style.setProperty("--flyout-accent", accent);
                button.width += 11; // Include the text offset beside the colour bar.
                accent = categoryColour;
            }
        }
    }
}

// Blockly uses the same scale for the toolbox flyout and the editor. Embedded
// projects keep their original size because their frames use unscaled bounds.
const workspaceBaseScale = isEmbed ? 1 : 1.1;
blocklyWorkspace = Blockly.inject(blocklyDiv, {
    media: 'blockly/media/',
    toolbox: document.getElementById('toolbox'),
    plugins: { flyoutsVerticalToolbox: CategoryFlyout },
    grid : {
		spacing : 25, 
		length : 1, 
		colour : '#888', 
		snap : true
    },
    trashcan : true,
    zoom: {
        controls: true,
        wheel: false,
        startScale: workspaceBaseScale,
        maxScale: 2.5 * workspaceBaseScale,
        minScale: 0.3 * workspaceBaseScale,
        scaleSpeed: 1.05
    },
    scrollbars : (isEmbed && embedOption.blockOnly) ? false : true,
    comments : true, 
	disable : true, 
    maxBlocks : Infinity, 
    rtl : false, 
    oneBasedIndex : false, 
    sounds : true, 
    readOnly: isEmbed,

    /* Option */
    renderer: localStorage.getItem("renderer") || "geras",
});

blockCategoryTooltips.trackFlyout(blocklyWorkspace);
blocklyWorkspace.addChangeListener(Blockly.Events.validateBlockSupport);

const addFlyoutBottomPadding = (workspace, paddingPixels = 80) => {
    const flyout = workspace.getFlyout();
    if (!flyout) return;

    const flyoutWorkspace = flyout.getWorkspace();
    const metricsManager = flyoutWorkspace.getMetricsManager();
    if (metricsManager.hasExtraBottomPadding) return;

    const getScrollMetrics = metricsManager.getScrollMetrics.bind(metricsManager);
    metricsManager.getScrollMetrics = function(getWorkspaceCoordinates, viewMetrics, contentMetrics) {
        const metrics = getScrollMetrics(getWorkspaceCoordinates, viewMetrics, contentMetrics);
        const scale = getWorkspaceCoordinates ? (flyoutWorkspace.scale || 1) : 1;
        metrics.height += paddingPixels / scale;
        return metrics;
    };
    metricsManager.hasExtraBottomPadding = true;
    flyoutWorkspace.resizeContents();
};

addFlyoutBottomPadding(blocklyWorkspace);

const workspaceZoomPercent = () => Math.round(blocklyWorkspace.scale / workspaceBaseScale * 100);

const updateWorkspaceViewStatus = () => {
    $("#workspace-actual-size").text(`${workspaceZoomPercent()}%`);

    if (typeof pjson !== "undefined" && pjson.version) {
        $("#app-current-version").text(String(pjson.version));
    }
};

blocklyWorkspace.addChangeListener(updateWorkspaceViewStatus);
updateWorkspaceViewStatus();

const zoomWorkspaceByFivePercent = direction => {
    const currentScale = blocklyWorkspace.scale;
    const { minScale, maxScale, scaleSpeed } = blocklyWorkspace.options.zoomOptions;
    const targetPercent = workspaceZoomPercent() + direction * 5;
    const targetScale = Math.min(maxScale, Math.max(minScale, targetPercent / 100 * workspaceBaseScale));
    if (targetScale === currentScale) return;

    const zoomAmount = Math.log(targetScale / currentScale) / Math.log(scaleSpeed);
    blocklyWorkspace.zoomCenter(zoomAmount);
    updateWorkspaceViewStatus();
};

if (!(isEmbed && embedOption.blockOnly)) {
    blocklyWorkspace.getParentSvg().addEventListener("wheel", event => {
        event.preventDefault();
        event.stopPropagation();
        zoomWorkspaceByFivePercent(event.deltaY < 0 ? 1 : -1);
    }, { passive: false, capture: true });
}

window.addEventListener('resize', Blockly.triggleResize, false);
Blockly.triggleResize();

const mainPane = document.querySelector(".page > .main");
let mainPaneResizeFrame = 0;

// Electron 9 lacks :focus-visible. Only show button outlines for keyboard navigation.
document.addEventListener("keydown", event => {
    if (event.key === "Tab") document.body.classList.add("keyboard-navigation");
}, true);
document.addEventListener("pointerdown", () => {
    document.body.classList.remove("keyboard-navigation");
}, true);

const updateMainPaneResponsiveLayout = width => {
    if (!mainPane || width <= 0) return;

    // Leave space for the framed menu, simulator switch and install button.
    mainPane.classList.toggle("main-layout-compact", width < 930);
    mainPane.classList.toggle("main-layout-narrow", width < 710);
    mainPane.classList.toggle("main-layout-tiny", width < 430);

    cancelAnimationFrame(mainPaneResizeFrame);
    mainPaneResizeFrame = requestAnimationFrame(() => {
        Blockly.triggleResize();
        if (typeof editor !== "undefined" && editor) editor.layout();
    });
};

if (typeof ResizeObserver !== "undefined" && mainPane) {
    const mainPaneResizeObserver = new ResizeObserver(entries => {
        if (entries.length) {
            updateMainPaneResponsiveLayout(mainPane.getBoundingClientRect().width);
        }
    });
    mainPaneResizeObserver.observe(mainPane);
    mainPaneResizeObserver.observe(blocklyArea);
    updateMainPaneResponsiveLayout(mainPane.getBoundingClientRect().width);
} else {
    const updateMainPaneFromWindow = () => {
        if (mainPane) updateMainPaneResponsiveLayout(mainPane.getBoundingClientRect().width);
    };
    window.addEventListener("resize", updateMainPaneFromWindow);
    updateMainPaneFromWindow();
}

/** Override Blockly.alert() with custom implementation. */
Blockly.dialog.setAlert((message, callback) => {
    Notiflix.Report.Info("Alert", message, "OK", callback);
});

/** Override Blockly.confirm() with custom implementation. */
Blockly.dialog.setConfirm((message, callback) => {
    Notiflix.Confirm.Show('Are you Confirm ?', message, 'Yes', 'No', function() {
        callback(true);
    },
    function() {
        callback(false);
    });
});

Notiflix.Confirm.Init({
    plainText: false
});

const showTextPrompt = (title, label, action, defaultValue, callback, dialogClass) => {
    // Keep user-entered names out of Notiflix's length-limited HTML template.
    const content = '<label for="prompt-input"></label><br><br><input type="text" id="prompt-input">';
    Notiflix.Confirm.Show(title, content, action, 'Cancel',
        () => callback(input.value), () => callback(null));
    const input = document.getElementById("prompt-input");
    if (dialogClass) input.closest(".notiflix-confirm").classList.add(dialogClass);
    input.labels[0].textContent = label;
    input.value = defaultValue ?? "";
    input.focus();
    input.select();
};

Blockly.dialog.setPrompt((message, defaultValue, callback) => {
    if (message === Blockly.Msg.NEW_VARIABLE_TITLE) {
        return showTextPrompt("New Variable", "Variable name", "Create", defaultValue, callback, "project-confirm");
    }
    // Blockly substitutes the original name for %1 before opening the dialog.
    const [prefix, suffix] = Blockly.Msg.RENAME_VARIABLE_TITLE.split("%1");
    if (message.startsWith(prefix) && message.endsWith(suffix)) {
        const name = message.slice(prefix.length, message.length - suffix.length);
        return showTextPrompt("Rename Variable", "New variable name", "Rename", defaultValue || name, callback);
    }
    if (message === "Enter new file name") {
        return showTextPrompt("New File", "File name", "Create", defaultValue, callback);
    }
    if (message === Blockly.Msg.CHANGE_VALUE_TITLE) {
        return showTextPrompt("Edit Value", "Value", "Apply", defaultValue, callback);
    }
    showTextPrompt("Enter Value", message, "OK", defaultValue, callback);
});

const selectRenderer = renderer => {
    localStorage.setItem("renderer", renderer);
    window.location.reload();
};

if (isElectron) {
    nodeFS.walk = (dir) => {
        return new Promise(resolve => {
            let files = [ ];
            dive(dir, (err, file) => {
                if (err) console.warn(`Could not read extension script directory ${dir}`, err);
                else files.push(file);
            }, () => {
                // A missing or inaccessible subdirectory must not discard the
                // healthy scripts already found in the same extension.
                resolve(files.sort());
            });
        });
    };

    nodeFS.ls = (dir) => {
        if (!nodeFS.existsSync(dir)) return [];
        try {
            return nodeFS.readdirSync(dir).filter(file => {
                if (file.startsWith(".")) return false;
                try {
                    return nodeFS.statSync(path.join(dir, file)).isDirectory();
                } catch (error) {
                    console.warn(`Could not read extension directory ${file}`, error);
                    return false;
                }
            }).sort();
        } catch (error) {
            console.warn(`Could not list extension directory ${dir}`, error);
            return [];
        }
    };
}

file_name_select = "main.xml";
// Blockly emits viewport and toolbox events while board scripts are still loading.
// The empty editor must not replace the saved project, even on a second reload.
let workspaceReady = false;

const updateWorkspace = () => {
    workspaceReady = false;
    if (file_name_select.endsWith(".xml")) { // Update block
        const code = fs.read(`/${file_name_select}`);
        const xml = code && Blockly.utils.xml.textToDom(code);
        blocklyWorkspace.clear();
        $("#mode-select-switch > li[data-value='1']").click();
        if (xml) {
            Blockly.Xml.domToWorkspace(xml, blocklyWorkspace);
            blocklyWorkspace.scrollCenter();
        }
    }

    if (file_name_select.endsWith(".py")) {  // Update code
        const code = fs.read(`/${file_name_select}`);
        $("#mode-select-switch > li[data-value='2']").click();
        editor.setValue(code || "");
    }
    workspaceReady = true;
}

let previousExtensionRegistrations = [];
const restorePreviousExtensionRegistrations = () => restoreBlockRegistrations(previousExtensionRegistrations);
// Internal loader: callers hold the board/extension group queue. Keep each
// script's ownership atomic so uninstall/reload cannot leave stale handlers.
const loadInstalledExtensionRegistrations = async () => {
    restorePreviousExtensionRegistrations();
    for (const source of await getInstalledExtensionSources()) {
        let files;
        try {
            files = sortExtensionScripts(source.isProject ? fs.walk(`${source.basePath}/blocks`)
                : await nodeFS.walk(path.join(source.basePath, "blocks")));
        } catch (error) {
            console.warn(`Could not load block scripts for extension ${source.id}`, error);
            continue;
        }
        for (const file of files) {
            const scriptPath = source.isProject ? `${source.basePath}/blocks/${file}` : file;
            try {
                const contents = source.isProject ? fs.read(scriptPath) : (await readFileAsync(scriptPath)).toString();
                await runJavaScript(contents, scriptPath, registrationLoadHooks(previousExtensionRegistrations));
            } catch (error) {
                NotifyE("Script run error: " + error.toString());
                console.error(error);
            }
        }
    }
};

/* Auto Save to localStorage */
const updataWorkspaceAndCategoryFromvFS = disable_load_fs => queueBlockRegistrationLoad(async () => {
    if (!vFSTree) vFSTree = {};
    await loadInstalledExtensionRegistrations();
    await updateBlockCategory();
    Blockly.Events.refreshBlockValidation(blocklyWorkspace);
    if (!disable_load_fs) updateWorkspace();
});

let hotUpdate = async () => {
    workspaceReady = false;
    if (!vFSTree) {
        vFSTree = { };
    }
    let configFileContent = fs.read("/config.json");
    if (configFileContent) {
        let projectConfig = JSON.parse(configFileContent);
        if (projectConfig) {
            // useMode = projectConfig?.mode || "block";
            boardId = projectConfig?.board || null;
            levelName = projectConfig?.level || null;
        }
    }

    const file_list = fs.ls("/");
    if (file_list.indexOf("main.py") >= 0) {
        useMode = "code";
        file_name_select = "main.py";
    } else {
        useMode = "block";
        file_name_select = "main.xml";
    }

    if ((!boardId) || (!levelName)) {
        boardId = boards[0].id;
        levelName = boards[0].level[0].name;
    }

    const loading = loadBoard();
    const requestedBoard = boardLoadId;
    await loading;
    if (requestedBoard === boardLoadId) updateWorkspace();
}


let loadCodeAlready = false;
let callHotUpdate = true;

if (isElectron) {
    for (let arg of sharedObj.argv) {
        if (arg.endsWith(".mby")) {
            let filePath = arg;
            console.log(filePath);
            if (nodeFS.existsSync(filePath)) {
                vFSTree = JSON.parse(nodeFS.readFileSync(filePath));
                projectFilePath = filePath;
                rememberRecentProject(filePath);
                $("#project-name").val(path.basename(filePath, ".mby"));
                loadCodeAlready = true;
                sharedObj.argv = [ ];
            }
            break;
        }
    }
}

{
    let openArg = pageParams.get("open");
    if (openArg) {
        (async (fileName) => {
            Notiflix.Block.Standard("body", 'Loading...');

            let fileContent = await fetch(`https://us-central1-ublock-c0a08.cloudfunctions.net/share/files/${fileName}`, { 
                method: "get",
                redirect: "follow"
            });

            fileContent = await fileContent.text();

            await openProjectFromData(fileContent, fileName);

            Notiflix.Block.Remove("body");

            if (isEmbed) {
                if (embedOption.blockOnly == 1) {
                    blocklyWorkspace.zoomControls_.svgGroup_.remove();
                }
                let { width, height } = blocklyWorkspace.getCanvas().getBBox();
                let updateFrameSize = window.parent.microBlock.updateFrameSize;
                if (updateFrameSize) {
                    let fSizeW = embedOption.width;
                    let fSizeH = embedOption.height;
                    if (fSizeW === 0) fSizeW = `${width + 20 + (embedOption.blockOnly != 1 ? 20 : 0)}px`;
                    if (fSizeH === 0) fSizeH = `${height + 20 + (embedOption.blockOnly != 1 ? 60 : 0)}px`;
                    updateFrameSize(embedOption.id, fSizeW, fSizeH);
                    setTimeout(() => {
                        blocklyWorkspace.scrollCenter();
                        if (embedOption.fit == 1) {
                            blocklyWorkspace.zoomToFit();
                        }
                    }, 10);
                }
            }
        })(openArg);
        callHotUpdate = false;
    }
}

if (!loadCodeAlready) {
    vFSTree = JSON.parse(localStorage.getItem("autoSaveFS"));
}

if (callHotUpdate) {
    hotUpdate().catch(error => {
        console.error("Could not restore the saved project", error);
        NotifyE("Could not restore the project. The saved copy is unchanged. Check Project History.");
    });
}

let saveCodeToLocal = () => {
    if (!workspaceReady) return false;
    const file_write_path = `/${file_name_select}`;
    if (file_write_path.endsWith(".xml")) {
        // fs.remove("/main.py");
        try {
            var xmlText = Blockly.Xml.domToPrettyText(Blockly.Xml.workspaceToDom(blocklyWorkspace));
            fs.write(file_write_path, xmlText);
        } catch (e) {
            console.error("Could not save the workspace", e);
            return false;
        }
    } else if (file_write_path.endsWith(".py")) {
        // fs.remove("/main.xml");
        fs.write(file_write_path, editor.getValue());
    }
    fs.write("/config.json", JSON.stringify({
        mode: useMode,
        board: boardId,
        level: levelName
    }));
    localStorage.setItem("autoSaveFS", JSON.stringify(vFSTree));
    if (typeof globalThis.queueProjectHistorySnapshot === "function") {
        globalThis.queueProjectHistorySnapshot("Auto Save");
    }
    return true;
};

blocklyWorkspace.addChangeListener(event => {
    if (!event.isUiEvent && event.type !== Blockly.Events.FINISHED_LOADING) saveCodeToLocal();
});
/* -------------- */

$("#save-project").click(async () => {
    if (!saveCodeToLocal()) {
        NotifyW("The workspace is not ready to save.");
        return;
    }

    if (!isElectron) {
        let data = JSON.stringify(vFSTree);
        let blob = new Blob([data], { type: "application/json" });
        let url = window.URL.createObjectURL(blob);

        let link = document.createElement("a");
        link.download = $("#project-name").val() + ".mby";
        link.href = url;
        link.click();

        window.URL.revokeObjectURL(url);
        statusLog("Save project");
        return;
    }

    if ((!projectFilePath) || saveAsFlag) {
        let result = await dialog.showSaveDialog({
            filters: [{
                name: "microBlock IDE",
                extensions: ["mby"]
            }],
            defaultPath: $("#project-name").val() + ".mby"
        });

        if (result.canceled) return;

        projectFilePath = result.filePath;
        saveAsFlag = false;
    }

    nodeFS.writeFile(projectFilePath, JSON.stringify(vFSTree), err => {
        if (err) {
            NotifyE("Save project fail: " + err.toString());
            return;
        }

        NotifyS("Save project at " + projectFilePath);
        statusLog("Save project at " + projectFilePath);
        rememberRecentProject(projectFilePath);
    });
});

let openProjectFromData = async (data, path) => {
    vFSTree = JSON.parse(data);
    await hotUpdate();
    if (!isEmbed) NotifyS("Open project " + path)
    statusLog("Open project " + path);
    $("#project-name").val(path.split(/[\\\/]/).pop().replace(".mby", ""));
}

const reportProjectOpenError = err => {
    if (err.code === "ENOENT" || err.code === "ENOTDIR") {
        NotifyE("Project file not found.");
        // Rebuilding the menu also removes missing paths from stored recents.
        globalThis.refreshApplicationMenu();
        return;
    }
    NotifyE("Open project fail: " + err.toString());
};

let openProject = async (filePath) => {
    if (isElectron && filePath) {
        // Avoid asking to discard unsaved changes for a stale recent entry.
        try {
            await nodeFS.promises.access(filePath);
        } catch (err) {
            return reportProjectOpenError(err);
        }
    }

    const confirmed = await confirmProjectChange("Open another project?", "Open Project");
    if (!confirmed) return;

    if (!isElectron) {
        let input = document.createElement("input");
        input.type = "file";
        input.accept = ".mby";
        input.addEventListener("change", function() {
            // console.log(this.files);
            let fileName = this.files[0].name.replace(".mby", "");
            let fr = new FileReader();
            fr.onload = async () => {
                openProjectFromData(fr.result, fileName);
            };
            fr.readAsText(this.files[0]);
        }, false); 
        input.click();
    } else {
        let OpenFilePath = null;
        if (!filePath) {
            let result = await dialog.showOpenDialogSync({
                properties: [
                'openFile'
                ],
                filters: [{ 
                    name: 'microBlock IDE', 
                    extensions: ['mby'] 
                }]
            });

            if (result == undefined) {
                return;
            }

            OpenFilePath = result[0];
        } else {
            OpenFilePath = filePath;
        }
        
        let data;
        try {
            data = await readFileAsync(OpenFilePath);
        } catch (err) {
            return reportProjectOpenError(err);
        }

        projectFilePath = OpenFilePath;
        await openProjectFromData(data, OpenFilePath);
        rememberRecentProject(OpenFilePath);
    }
};

$("#open-project").click(async () => {
    openProject();
});

$("#open-help").click(() => {
    ShowDialog($("#help-dialog"));
});

$("#open-help-website").click(() => {
    if (!isElectron) {
        window.open("https://github.com/inexglobal/microBlock-IDE", "_blank");
    } else {
        shell.openExternal("https://github.com/inexglobal/microBlock-IDE");
    }
});

let imageSelectUpdate = (sel) => {
    $(sel).find("li > div").click(function() {
        $(sel).find("li > div").removeClass("active");
        $(this).addClass("active");
    });
};

$(() => {
    for (sel of $(".image-select")) {
        imageSelectUpdate(sel);
    }
});

let statusLog = text => {
    let now = new Date();
    $("#text-status").text(`${text} at ${now.getHours()}:${(now.getMinutes() < 10 ? "0" : "")}${now.getMinutes()}:${(now.getSeconds() < 10 ? "0" : "")}${now.getSeconds()}`);
};

$(document).keydown(function(event) {
    // console.log(event)
    if (event.ctrlKey) {
        let key = event.key;
        if (key === 's') { // Ctrl + S -> Save
            event.preventDefault();
            $("#save-project").click();
        } else if (key === 'n') { // Ctrl + N -> New
            event.preventDefault();
            $("#new-project").click();
        } else if (key === 'o') { // Ctrl + O -> Open
            event.preventDefault();
            $("#open-project").click();
        } else if (key === 'h') { // Ctrl + H -> Help
            event.preventDefault();
            $("#open-help").click();
        } else if (key === 't') { // Ctrl + T -> Terminal
            event.preventDefault();
            $("#open-terminal").click();
        } else if (key === 'u') { // Ctrl + U -> Upload
            event.preventDefault();
            $("#upload-program").click();
        } 
    }

    return true;
});

$("body")[0].addEventListener("drop", (e) => {
    e.preventDefault();

    if (e.dataTransfer.items.length > 0) {
        let fPath = e.dataTransfer.items[0].getAsFile().path;
    
        // console.log(fPath);
        if (fPath.endsWith(".mby")) {
            openProject(fPath);
        }
    }
});

$("body")[0].addEventListener("dragover", (e) => {
    e.preventDefault();
});

// Auto Port connect (only on Electron)
let autoConnectFlag = true;
let timerAutoConnect = null;

let autoConnectCheck = async () => {
    const canConnect = () => autoConnectFlag && isElectron && !serialPort && !serialOpenPromise &&
        deviceMode === MODE_REAL_DEVICE;
    let retryDelay = 500;
    try {
        if (!boardId || !canConnect()) return;
        const board = boards.find(board => board.id === boardId);
        const usb = board?.usb?.[0];
        if (!usb) return;

        const ports = await serialAPI.list();
        // The user could select another board or connect while list() is pending.
        if (board.id !== boardId || !canConnect()) return;
        const port = ports.find(info => info.productId === usb.productId && info.vendorId === usb.vendorId);
        if (port && !await serialConnectElectron(port.path, true)) retryDelay = 5000;
    } catch (error) {
        console.warn("Serial auto-connect failed", error);
        retryDelay = 5000;
    } finally {
        if (timerAutoConnect) clearTimeout(timerAutoConnect);
        timerAutoConnect = setTimeout(autoConnectCheck, autoConnectFlag ? retryDelay : 5000);
    }
};
if (isElectron) {
    autoConnectCheck();

    const compareAppVersions = (leftVersion, rightVersion) => {
        const parseVersion = version => {
            const normalizedVersion = String(version || "")
                .trim()
                .replace(/^v/i, "")
                .split("+")[0];
            const [coreVersion, ...prereleaseParts] = normalizedVersion.split("-");

            return {
                core: coreVersion.split(".").map(part => Number.parseInt(part, 10) || 0),
                prerelease: prereleaseParts.join("-").split(".").filter(Boolean)
            };
        };

        const left = parseVersion(leftVersion);
        const right = parseVersion(rightVersion);
        const coreLength = Math.max(left.core.length, right.core.length);

        for (let index = 0; index < coreLength; index += 1) {
            const leftPart = left.core[index] || 0;
            const rightPart = right.core[index] || 0;

            if (leftPart > rightPart) return 1;
            if (leftPart < rightPart) return -1;
        }

        if (!left.prerelease.length && right.prerelease.length) return 1;
        if (left.prerelease.length && !right.prerelease.length) return -1;

        const prereleaseLength = Math.max(left.prerelease.length, right.prerelease.length);
        for (let index = 0; index < prereleaseLength; index += 1) {
            if (index >= left.prerelease.length) return -1;
            if (index >= right.prerelease.length) return 1;

            const leftPart = left.prerelease[index];
            const rightPart = right.prerelease[index];

            const leftIsNumber = /^\d+$/.test(leftPart);
            const rightIsNumber = /^\d+$/.test(rightPart);
            if (leftIsNumber && !rightIsNumber) return -1;
            if (!leftIsNumber && rightIsNumber) return 1;

            const leftValue = leftIsNumber ? Number(leftPart) : leftPart;
            const rightValue = rightIsNumber ? Number(rightPart) : rightPart;
            if (leftValue > rightValue) return 1;
            if (leftValue < rightValue) return -1;
        }

        return 0;
    };

    // Update Check
    checkUpdate = async () => {
        let lastPackageFile = await fetch("https://api.github.com/repos/inexglobal/microBlock-IDE/contents/package.json");
        if (lastPackageFile.status !== 200) {
            console.error("Get package.json fail");
            return;
        }
        lastPackageFile = await lastPackageFile.json();
        lastPackageFile = Base64.decode(lastPackageFile.content);
        lastPackageFile = JSON.parse(lastPackageFile);
        if (Object.prototype.hasOwnProperty.call(lastPackageFile, "version")) {
            if (compareAppVersions(lastPackageFile.version, pjson.version) > 0) {
                console.log("microBlock IDE offline have new version", lastPackageFile.version, pjson.version);
                NotifyI("microBlock IDE offline have new version");
            } else {
                console.log("microBlock IDE offline now is last version", lastPackageFile.version, pjson.version);
            }
        } else {
            console.error("package.json error", lastPackageFile);
        }
    }

    checkUpdate();
}

$(() => $("#full-loading").fadeOut());

