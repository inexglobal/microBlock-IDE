// Run in an isolated, in-memory partition. Never use the user's IDE storage.
const { app, BrowserWindow, protocol, session } = require("electron");
const assert = require("assert").strict;
const path = require("path");
const root = path.resolve(__dirname, "../microBlock-IDE");
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

app.disableHardwareAcceleration();
if (process.platform === "linux") app.commandLine.appendSwitch("no-sandbox");
protocol.registerSchemesAsPrivileged([{
    scheme: "microblock",
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
}]);

app.whenReady().then(async () => {
    const partition = "workspace-reload-" + Date.now();
    const ses = session.fromPartition(partition);
    let delayBoard = false;
    ses.protocol.registerFileProtocol("microblock", (request, done) => {
        const file = decodeURIComponent(new URL(request.url).pathname);
        const serve = () => done({ path: path.join(root, file) });
        if (delayBoard && file.endsWith("/blocks/blocks_display.js")) setTimeout(serve, 3000);
        else serve();
    });
    ses.webRequest.onBeforeRequest({ urls: ["http://*/*", "https://*/*"] }, (_, done) => done({ cancel: true }));
    const win = new BrowserWindow({
        show: false,
        webPreferences: { partition, nodeIntegration: false, backgroundThrottling: false, worldSafeExecuteJavaScript: true }
    });
    const page = win.webContents;
    page.setUserAgent("microBlock reload regression Chromium/83.0");
    const run = code => page.executeJavaScript(code);
    const waitFor = async (condition, label) => {
        for (let n = 0; n < 200; n++) {
            if (await condition()) return;
            await sleep(50);
        }
        throw new Error("Timed out waiting for " + label);
    };
    const ready = () => waitFor(() => run("workspaceReady"), "workspace restoration");
    const reload = async () => {
        const loaded = new Promise(resolve => page.once("did-finish-load", resolve));
        page.reloadIgnoringCache();
        await loaded;
    };
    const open = async project => {
        await run(`openProjectFromData(${JSON.stringify(JSON.stringify(project))}, "Test.mby")`);
        await ready();
    };
    await win.loadURL("microblock://./index.html");
    await ready();
    const config = JSON.stringify({ board: "ipst-wifi-5", level: "Beginner", mode: "block" });
    const project = {
        "config.json": config,
        "main.xml": '<xml xmlns="https://developers.google.com/blockly/xml"><block type="display_draw_text" id="first">' +
            '<next><block type="display_draw_text" id="second"></block></next></block></xml>'
    };
    const savedCount = () => run(`(JSON.parse(localStorage.getItem("autoSaveFS"))["main.xml"].match(/<block /g) || []).length`);
    const checkBlocks = async () => {
        assert.equal(await run("boardId"), "ipst-wifi-5");
        assert.equal(await run('blocklyWorkspace.getBlockById("first").getNextBlock().id'), "second");
        assert.equal(await savedCount(), 2);
    };
    await open(project);
    await reload();
    await ready();
    await checkBlocks();

    // Resize while a board script is pending, then reload again before it arrives.
    delayBoard = true;
    await reload();
    assert.equal(await run("workspaceReady"), false);
    await run("blocklyWorkspace.zoomCenter(1); Blockly.triggleResize();");
    await sleep(150);
    assert.equal(await savedCount(), 2);
    delayBoard = false;
    await reload();
    await ready();
    await checkBlocks();
    assert.equal(await run('readProjectHistory().some(item => !JSON.parse(item.data)["main.xml"]?.includes("<block "))'), false);

    // A Code preview must close floating Blockly widgets and retain the view,
    // including when the hidden workspace receives a window resize event.
    const settle = () => sleep(150);
    const switchTo = async mode => {
        await run(`document.querySelector('#mode-select-switch [data-value="${mode}"]').click()`);
        await waitFor(() => run(`useMode === "${mode === 1 ? "block" : "code"}"`), "editor switch");
        await waitFor(() => run(`document.querySelector('#mode-select-switch li.active')?.dataset.value === "${mode}"`),
            "mode switch indicator");
        await settle();
    };
    const viewport = () => run(`(() => {
        const { viewLeft, viewTop, viewWidth, viewHeight } = blocklyWorkspace.getMetrics();
        return [viewLeft + viewWidth / 2, viewTop + viewHeight / 2, blocklyWorkspace.scale];
    })()`);
    await run("blocklyWorkspace.zoomCenter(1); blocklyWorkspace.scroll(95, 130)");
    await settle();
    const original = await viewport();
    await run("blocklyWorkspace.showContextMenu(new MouseEvent('contextmenu', {button: 2, clientX: 400, clientY: 200}))");
    assert.equal(await run("Blockly.WidgetDiv.isVisible()"), true);
    for (const resize of [false, true]) {
        await switchTo(2);
        assert.equal(await run("Blockly.WidgetDiv.isVisible()"), false);
        if (resize) {
            win.setContentSize(980, 680);
            await settle();
        }
        await switchTo(1);
        const [x, y, scale] = await viewport();
        assert.ok(Math.abs(x - original[0]) < 1 && Math.abs(y - original[1]) < 1, "Workspace center changed");
        assert.equal(scale, original[2]);
        await checkBlocks();
    }

    // Intentional deletion must still be saved.
    await run("blocklyWorkspace.clear()");
    await waitFor(async () => await savedCount() === 0, "deletion to be saved");
    await reload();
    await ready();
    assert.equal(await run("blocklyWorkspace.getAllBlocks(false).length"), 0);

    const source = "print(42)";
    await open({ "config.json": config, "main.py": source });
    await reload();
    await ready();
    await sleep(100);
    assert.equal(await run("editor.getValue()"), source);
    await run("NotifyConfirm = async () => true; void 0");
    await switchTo(1);
    assert.ok(await run(`(() => {
        const rect = blocklyWorkspace.getTopBlocks(false)[0].getSvgRoot().getBoundingClientRect();
        const view = blocklyWorkspace.getMetrics();
        return Math.abs(rect.x + rect.width / 2 - view.absoluteLeft - view.viewWidth / 2) < 12 &&
            Math.abs(rect.y + rect.height / 2 - blocklyArea.getBoundingClientRect().top - view.viewHeight / 2) < 12;
    })()`), "Converted Python should be centered");

    assert.ok(await run(`(() => {
        const menu = document.getElementById("file-explorer-open-btn");
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
        menu.focus();
        const keyboardOutline = getComputedStyle(menu).outlineStyle;
        menu.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        return keyboardOutline !== "none" && getComputedStyle(menu).outlineStyle === "none" &&
            Array.from(document.querySelectorAll(".main > header button, .control-box button"))
                .filter(button => button.offsetWidth && !button.disabled)
                .every(button => getComputedStyle(button).boxShadow !== "none");
    })()`), "Raised toolbar buttons with keyboard-only outlines");

    // Compare the rendered styles, including shadows inherited from different headers.
    assert.ok(await run(`(() => {
        const closeButtons = document.querySelectorAll("header button.close-dialog, header button.close-btn");
        const reference = document.querySelector("#port-select-dialog .popup-close");
        const properties = ["width", "height", "fontSize", "color", "backgroundColor", "backgroundImage",
            "border", "borderRadius", "boxShadow", "padding"];
        const expected = getComputedStyle(reference);
        return expected.width === "30px" && expected.boxShadow !== "none" &&
            Array.from(closeButtons).every(button => {
                const style = getComputedStyle(button);
                return button.classList.contains("popup-close") &&
                    properties.every(property => style[property] === expected[property]);
            });
    })()`), "All popup close icons match Select Device Port");

    // Exercise all four editor layouts, including the two-row phone toolbar.
    await run("$('#switch-to-sim-mode, #install-pwa').show(); void 0");
    for (const width of [1100, 740, 620, 440, 360]) {
        win.setContentSize(width, 620);
        await settle();
        assert.ok(await run(`(() => {
            const rect = selector => document.querySelector(selector).getBoundingClientRect();
            const menu = document.querySelector("#file-explorer-open-btn");
            const [block, code] = document.querySelectorAll("#mode-select-switch > li");
            const bar = rect(".control-box");
            const upload = rect("#upload-program");
            const open = rect("#open-project");
            return menu.getBoundingClientRect().left > bar.left && parseFloat(getComputedStyle(menu).borderWidth) > 0 &&
                Math.abs(block.getBoundingClientRect().width - code.getBoundingClientRect().width) < 1 &&
                rect(".header-logo").right <= rect("#mode-select-switch").left && rect("#code-share").right <= bar.right &&
                Math.abs(upload.left + upload.width / 2 - bar.left - bar.width / 2) < 1 &&
                (open.right < upload.left || open.bottom < upload.top) && upload.right < rect("#open-note").left;
        })()`), "Toolbar layout at " + width);
    }
    console.log("Workspace reload, editor mode and toolbar checks passed");
    // Let Electron 9 finish tearing down the renderer before quitting on Windows.
    await win.loadURL("about:blank");
    app.once("window-all-closed", () => setTimeout(() => app.quit(), 500));
    win.destroy();
}).catch(error => {
    console.error(error);
    app.exit(1);
});
