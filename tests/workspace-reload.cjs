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
    console.log("Workspace reload checks passed");
    app.exit(0);
}).catch(error => {
    console.error(error);
    app.exit(1);
});
