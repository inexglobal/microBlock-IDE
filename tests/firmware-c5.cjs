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
    boardId = "ipst-wifi";
    await firmwareUpgradeFlow();
    check(popup.startsWith("/firmware.html?board=ipst-wifi&"), "Classic ESP32 popup");
    popup = null;
    boardId = board.id;
    await firmwareUpgradeFlow();
    check(!popup && $(".c5-erase-warning").is(":visible"), "C5 reuses the IDE dialog and warns before erase");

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
        options.reportProgress(0, 1, 2);
        check($(".progress-box > .caption").text().includes("50.00%"), "Flash progress");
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
    let uploads = 0;
    let banner = { version: firmware.version, date: firmware.date };
    UploadViaREPL.prototype.start = async () => {};
    UploadViaREPL.prototype.getFirmwareInfo = async () => banner;
    UploadViaREPL.prototype.upload = async () => { uploads++; };
    UploadViaREPL.prototype.end = async () => {};
    await realDeviceUploadFlow("print(1)");
    check(uploads === 1, "The bundled build can run a program");
    banner = { version: "v1.28.0", date: "2026-04-01" };
    await realDeviceUploadFlow("print(2)").catch(() => {});
    check(uploads === 1 && $("#firmware-upgrade-dialog article.todo").is(":visible"), "Offer the C5 upgrade for older builds");
    let retry;
    $("#upload-program").off("click").on("click", () => { retry = realDeviceUploadFlow("print(2)"); });
    $("#continue-upload").click();
    await retry;
    check(uploads === 2 && !skipFirmwareUpgrade, "Continue bypasses the prompt once");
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
    console.log("ESP32-C5 firmware checks passed");
    app.exit(0);
}).catch(error => {
    console.error(error);
    app.exit(1);
});
