// Run with electron tests/firmware-c5.cjs. No native serial devices are opened.
const { app, BrowserWindow, protocol, session } = require("electron");
const path = require("path");
const root = path.resolve(__dirname, "../microBlock-IDE");

app.disableHardwareAcceleration();
if (process.platform === "linux") app.commandLine.appendSwitch("no-sandbox");
protocol.registerSchemesAsPrivileged([{
    scheme: "microblock",
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
}]);

async function checkFirmware() {
    const check = (condition, name) => { if (!condition) throw new Error(name); };
    const { ESPLoader, getStubJsonByChipName } = await import("/firmware-update/esptool-js/bundle.js");
    const stub = await getStubJsonByChipName("ESP32-C5");
    check(stub.decodedText.length > 0, "C5 flasher stub is bundled");
    const board = boards.find(b => b.id === "ipst-wifi-5");
    const firmware = board.firmware[0];
    check(board.chip === "ESP32" && firmware.cpu === "ESP32-C5", "ESP32 family with C5 firmware");
    check(firmware.path === "firmware/IPST-WiFi5-20260824-v1.29.0.bin", "Board-specific binary");

    check(board.uploadMode === "REPL", "Skip the legacy upload handshake");
    let popup, writes = 0, connections = 0, chip = 23;
    const signals = [];
    window.open = url => { popup = url; };
    const rp2Boards = boards.filter(b => b.chip?.startsWith("RP2") && b.firmware?.length);
    const bootNote = $("#firmware-upgrade-dialog .note-for-rp2");
    check(rp2Boards.length && bootNote.text() === "Hold BOOT Button and press RESET button", "RP2 boot instruction");
    for (const rp2 of rp2Boards) {
        boardId = rp2.id;
        await firmwareUpgradeFlow();
        check(bootNote.is(":visible") && bootNote.css("color") === "rgb(255, 0, 0)" &&
            !$("#install-firmware-button").prop("disabled"), "Red BOOT instructions and UF2 download for " + boardId);
    }
    const originalClick = HTMLAnchorElement.prototype.click;
    try {
        HTMLAnchorElement.prototype.click = function () { check(this.download === "firmware.uf2", "UF2 download"); };
        await $("#install-firmware-button").triggerHandler("click");
        check(bootNote.is(":visible") && $("#firmware-upgrade-status").text().includes("Downloaded UF2"),
            "Keep the BOOT instructions during manual UF2 copying");
    } finally {
        HTMLAnchorElement.prototype.click = originalClick;
    }
    $("#firmware-upgrade-dialog .close-btn").first().click();
    boardId = "ipst-wifi";
    await firmwareUpgradeFlow();
    check(popup.startsWith("/firmware.html?board=ipst-wifi&"), "Classic ESP32 popup");
    popup = null;
    await firmwareUpgradeFlow({ microPythonMissing: true, fromUpload: true });
    check(!popup && !bootNote.is(":visible") && $("#firmware-upgrade-dialog article.todo").is(":visible") &&
        !$("#continue-upload").is(":visible"), "Missing MicroPython prompts in place and cannot be skipped");
    const versions = boards.find(b => b.id === boardId).firmware;
    const choice = document.querySelector("button.firmware-choice");
    const options = document.getElementById("firmware-options");
    const press = key => choice.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
    const dialog = document.querySelector("#firmware-upgrade-dialog > section");
    const install = document.getElementById("install-firmware-button");
    const height = dialog.offsetHeight;
    const installTop = install.getBoundingClientRect().top;
    choice.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    choice.click();
    check(!options.hidden && options.children.length === versions.length, "Offer every firmware version");
    check(dialog.offsetHeight === height && install.getBoundingClientRect().top === installTop,
        "Opening the firmware list keeps the dialog and buttons in place");
    check(getComputedStyle(choice).outlineStyle === "none" && getComputedStyle(options.children[0]).boxShadow === "none",
        "Mouse selection adds no focus frame");
    press("ArrowDown");
    check(getComputedStyle(choice).outlineStyle !== "none", "Keyboard focus stays visible");
    press("Escape");
    check(options.hidden && $("#firmware-version-select").val() === "0", "Escape cancels version changes");
    const close = dialog.querySelector("header .close-btn");
    close.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    close.focus();
    check(getComputedStyle(close).outlineStyle === "none", "Clicking Close adds no focus frame");
    choice.click();
    options.children[1].click();
    check(options.hidden && choice.textContent === versions[1].name &&
        $("#firmware-version-select").val() === "1", "Click selects the second firmware");
    press("Enter");
    press("Home");
    press("Enter");
    check(options.hidden && $("#firmware-version-select").val() === "0", "Keyboard selection updates the file index");
    choice.click();
    options.children[1].click();

    // Exercise the classic in-page loader with a borrowed Web Serial writer.
    const captions = [];
    const sent = [];
    serialPort = { writable: new WritableStream({ write(bytes) { sent.push(...bytes); } }) };
    writer = serialPort.writable.getWriter();
    const borrowedWriter = writer;
    const flashData = EspStubLoader.prototype.flashData;
    let selectedFile;
    EspStubLoader.prototype.flashData = function (data, offset, file) {
        selectedFile = file;
        return flashData.call(this, data, offset, file);
    };
    Object.assign(EspLoader.prototype, {
        connect: () => true, sync() { return this.writeToStream([0xc0, 0x08]); },
        chipName: () => "ESP32", macAddr: () => [],
        runStub() { return new EspStubLoader(this); },
        checkCommand() {}, disconnect() {},
        flashBlock() { captions.push($("#firmware-upgrade-dialog .caption").text()); }
    });
    await $("#install-firmware-button").triggerHandler("click");
    check(selectedFile === versions[1].path, "Installer uses the selected firmware file");
    check(captions.length > 1 && captions[0].startsWith("Write at 0x00001000 (") &&
        captions[1].startsWith("Write at 0x00005000 (") && captions.pop().endsWith("(100%)"),
        "Classic ESP32 shows the actual flash address for each block");
    check(writer === borrowedWriter && sent[0] === 0xc0 && !firmwareUpdateMode, "Classic ESP32 reuses the serial writer");
    boardId = board.id;
    await firmwareUpgradeFlow();
    check(!document.querySelector("#firmware-options, button.firmware-choice") &&
        $(".firmware-choice").text() === firmware.name && $("#firmware-version-select").val() === "0",
        "A single firmware is displayed directly and resets the previous board selection");
    check(!popup && $(".firmware-erase-warning").is(":visible") && $("#continue-upload").is(":visible"),
        "C5 reuses the IDE dialog, warns before erase and restores Continue");

    // Keep the actual transport, firmware fetch and checksum. Replace hardware I/O.
    serialPort = { getInfo: () => ({}), setSignals: async flags => signals.push(flags) };
    writer = { write: async () => {} };
    ESPLoader.prototype.main = async function () {
        connections++;
        await this.transport.connect(115200);
        this.transport.readLoop();
        await this.transport.setSignals(false, true);
        await this.transport.write(new Uint8Array([1, 2]));
        this.chip = this.romFromChipId(chip);
    };
    ESPLoader.prototype.writeFlash = async function (options) {
        writes++;
        const [{ address, data }] = options.fileArray;
        check(address === 0x2000 && address === this.chip.BOOTLOADER_FLASH_OFFSET, "C5 flash address");
        check(data[0x8000 - address] === 0xaa && data[0x10000 - address] === 0xe9, "Partition and app locations");
        check(options.flashFreq === "keep" && options.flashMode === "keep", "Keep C5 image parameters");
        const caption = () => $("#firmware-upgrade-dialog .progress-box > .caption").text();
        options.reportProgress(0, 0, 100);
        check(caption() === "Write at 0x00002000 (0%)", "C5 initial flash address");
        this.info("Writing at 0xabcd... (3%)");
        options.reportProgress(0, 3, 100);
        check(caption() === "Write at 0x0000ABCD (3%)" &&
            $("#firmware-upgrade-dialog .back-drop")[0].style.width === "3%", "C5 uses the decompressed address");
        this.info("Writing at 0x1e1000... (100%)");
        options.reportProgress(0, 100, 100);
        check(caption() === "Write at 0x001E1000 (100%)", "C5 final flash progress");
    };
    const run = async () => {
        await $("#install-firmware-button").triggerHandler("click");
        check(firmwareInput === null && autoConnectFlag, "Serial input and auto-connect restored");
        return $("#firmware-upgrade-status").text();
    };
    const success = await run();
    check(success.includes("Successful") && writes === 1, success);
    const [assertReset, releaseReset] = signals.slice(-2);
    check(!assertReset.dataTerminalReady && assertReset.requestToSend &&
        !releaseReset.dataTerminalReady && !releaseReset.requestToSend, "Reset into MicroPython");
    chip = 13; // ESP32-C6
    check((await run()).includes("Expected ESP32-C5") && writes === 1, "Wrong chip blocked before erase");
    firmware.sha256 = "invalid";
    check((await run()).includes("checksum") && connections === 2 && writes === 1, "Corrupt image blocked before connection");

    // The custom firmware has a regular MicroPython prompt instead of "wait upload".
    window.extra_files = [];
    const programs = [];
    let banner = "v1.29.0-dirty on 2026-12-22";
    let raw = false, ready = false, fileOpen = false, program = "";
    const rawPrompt = "raw REPL; CTRL-B to exit\r\n>";
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();
    const prompt = () => "\r\nMicroPython " + banner + "; IPST-WiFi5 with ESP32-C5\r\n>>> ";
    sleep = async () => {};
    // Trigger the actual Upload button with an open, silent port.
    $("#firmware-upgrade-dialog .close-btn").first().click();
    await $("#upload-program").triggerHandler("click");
    check($("#firmware-upgrade-dialog article.todo").is(":visible") && $("#firmware-prompt").text().includes("not detected") &&
        !$("#continue-upload").is(":visible") && !$("#upload-program").prop("disabled") && writes === 1,
        "Upload prompts on missing MicroPython without starting another flash");
    $("#firmware-upgrade-dialog .close-btn").first().click();
    signals.length = 0;
    writer.write = async bytes => {
        // Simulate a board stuck until the first hardware reset.
        if (!signals.length) return;
        const command = decoder.decode(bytes);
        if (command === "\r\x03\x03") return;
        if (command === "\r\x02" || command === "\x02") {
            raw = false;
            serialLastData += prompt();
        } else if (command === "\r\x01") {
            raw = true;
            ready = false;
            serialLastData += rawPrompt;
        } else if (command === "\x04") {
            if (raw) {
                ready = true;
                serialLastData += "MPY: soft reboot\r\n" + rawPrompt;
            } else {
                check(!fileOpen && program, "Run main.py only after writing it");
                programs.push(program);
                serialLastData += prompt();
            }
        } else {
            check(raw && ready && command.endsWith("\x04"), "Write commands require a fresh raw REPL");
            let output = "";
            if (command.startsWith('f = open("main.py"')) {
                fileOpen = true;
                if (command.includes('"w"')) program = "";
            } else if (command.startsWith("p(w(") && fileOpen) {
                const text = JSON.parse(command.slice(4, -3));
                program += text;
                output = encoder.encode(text).length + "\r\n";
            } else if (command === "f.close()\x04" && fileOpen) {
                fileOpen = false;
            } else throw new Error("Unexpected serial command " + command);
            serialLastData += "OK" + output + "\x04\x04>";
        }
    };
    const code = "import display\n\ndisplay.text(str('Hello!'), 0, 0, 1)\ndisplay.show()\n";
    await realDeviceUploadFlow(code);
    check(programs.length === 1 && programs[0] === code, "Upload the display example and start it once");
    check(signals.length === 2 && signals[0].requestToSend && !signals[1].requestToSend, "Recover from a silent board");
    banner = "v1.28.0 on 2026-04-01";
    await realDeviceUploadFlow("print(2)").catch(() => {});
    check(programs.length === 1 && $("#firmware-upgrade-dialog article.todo").is(":visible") &&
        $("#firmware-prompt").text().includes("out of date") && $("#continue-upload").is(":visible"),
        "Offer the C5 upgrade for older builds");
    let retry;
    $("#upload-program").off("click").on("click", () => { retry = realDeviceUploadFlow("print(2)"); });
    $("#continue-upload").click();
    await retry;
    check(programs.length === 2 && programs[1] === "print(2)" && !skipFirmwareUpgrade, "Continue bypasses the prompt once");
    check(signals.length === 2, "Responsive boards do not require another hardware reset");
}

app.whenReady().then(async () => {
    const partition = "c5-test-" + Date.now();
    const ses = session.fromPartition(partition);
    ses.protocol.registerFileProtocol("microblock", (req, done) => {
        done({ path: path.join(root, decodeURIComponent(new URL(req.url).pathname)) });
    });
    ses.webRequest.onBeforeRequest({ urls: ["http://*/*", "https://*/*"] }, (_, done) => done({ cancel: true }));
    const win = new BrowserWindow({ show: false, webPreferences: { partition, nodeIntegration: false } });
    win.webContents.setUserAgent("microBlock firmware regression Chromium/83.0");
    await win.loadURL("microblock://./index.html");
    await win.webContents.executeJavaScript("(" + checkFirmware.toString() + ")()");
    console.log("RP2, ESP32 and ESP32-C5 firmware checks passed");
    // Let Electron 9 finish tearing down the renderer before quitting on Windows.
    await win.loadURL("about:blank");
    app.once("window-all-closed", () => setTimeout(() => app.quit(), 500));
    win.destroy();
}).catch(error => {
    console.error(error);
    app.exit(1);
});
