// Run with electron tests/serial-connection.cjs. No native serial devices are opened.
const { app, BrowserWindow } = require("electron");
const fs = require("fs");
const path = require("path");

app.disableHardwareAcceleration();
if (process.platform === "linux") app.commandLine.appendSwitch("no-sandbox");

async function checkConnections() {
    const check = (condition, message) => { if (!condition) throw new Error(message); };
    const opens = [], messages = [], signals = [], firmwareDialogs = [];
    let writes = 0;
    class MockPort {
        constructor(path, options, onOpen) {
            this.path = path;
            this.isOpen = false;
            this.finish = error => {
                this.isOpen = !error;
                onOpen(error);
            };
            opens.push(this);
        }
        on(event, handler) { if (event === "data") this.data = handler; }
        close(done) { this.isOpen = false; if (done) done(); }
        set(flags, done) {
            signals.push({ ...flags });
            if (done) done();
        }
        write(bytes, done) {
            writes++;
            // An open COM port need not be running MicroPython.
            done();
        }
    }

    Object.assign(window, {
        serialAPI: MockPort, sharedObj: {}, autoConnectFlag: true,
        boardId: "ipst-wifi-5",
        boards: [
            { id: "ipst-wifi-5", chip: "ESP32", uploadMode: "REPL", firmware: [{ cpu: "ESP32-C5" }] },
            { id: "ipst-wifi", chip: "ESP32", firmware: [{ cpu: "ESP32" }] },
            { id: "pico-x", chip: "RP2350", uploadMode: "MSC", mscSize: 4096, firmware: [{ cpu: "RP2350" }] }
        ],
        MODE_REAL_DEVICE: 1, deviceMode: 1, skipFirmwareUpgrade: false, firmwareUpdateMode: false,
        appendTerminalOutput: () => {},
        fs: { ls: () => ["main.py"], read: () => "print(1)" },
        Buffer: { from: data => typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data) },
        Terminal: class { loadAddon() {} open() {} onData() {} },
        FitAddon: { FitAddon: class {} },
        NotifyS: msg => messages.push(msg), NotifyE: msg => messages.push(msg),
        NotifyW: msg => messages.push(msg), statusLog: msg => messages.push(msg),
        firmwareUpgradeFlow: options => firmwareDialogs.push(options)
    });
    showPortSelect = async () => "COM4";
    sleep = async () => {};
    const upload = () => $("#upload-program").triggerHandler("click");
    const nextTurn = () => new Promise(resolve => setTimeout(resolve, 0));
    const denied = () => new Error("Opening COM4: Access denied");
    const checkFailedUpload = (missingFirmware = false) => {
        check(!messages.some(msg => /upload successful/i.test(msg)), "Failed upload reported success");
        if (missingFirmware) {
            check(firmwareDialogs.length === 1 && firmwareDialogs[0].fromUpload &&
                firmwareDialogs[0].microPythonMissing, "Missing MicroPython did not prompt exactly once");
            firmwareDialogs.length = 0;
        } else {
            check(!firmwareDialogs.length, "Connection failure prompted a firmware upgrade");
        }
        check(!$("#upload-program").prop("disabled"), "Upload button stayed disabled");
    };

    const manual = upload();
    await nextTurn();
    check(opens.length === 1 && opens[0].path === "COM4", "Manual upload did not request COM4");
    opens[0].finish(denied());
    await manual;
    check(!serialPort && !writes, "Denied connection became usable");
    checkFailedUpload();
    check(messages.some(msg => /COM4.*(busy|denied)/i.test(msg)), "Missing access denied explanation");

    const automatic = serialConnectElectron("COM4", true);
    await nextTurn();
    check(opens.length === 2 && !serialPort, "Pending port published before open succeeded");
    const duplicate = serialConnectElectron("COM4", true);
    const overlapping = upload();
    await nextTurn();
    check(opens.length === 2 && !serialPort, "Overlapping requests opened COM4 twice");
    opens[1].finish(denied());
    await Promise.all([automatic, duplicate, overlapping]);
    check(!serialPort && !writes, "An upload wrote to a pending or rejected port");
    checkFailedUpload();

    const retry = serialConnectElectron("COM4");
    await nextTurn();
    check(opens.length === 3 && !serialPort, "Could not retry connection after access denied");
    opens[2].finish(null);
    check(await retry && serialPort === opens[2], "Open port was not published on success");
    await upload();
    check(writes > 0 && opens.length === 3, "REPL handshake did not use the open port");
    check(signals.length === 3 && signals.every(s => !s.dtr) &&
        !signals[0].rts && signals[1].rts && !signals[2].rts, "C5 did not retry with a single reset");
    checkFailedUpload(true);
    check(messages.some(msg => /MicroPython did not respond.*COM4/i.test(msg)), "Missing REPL timeout explanation");

    const port = opens[2];
    port.write = (bytes, done) => done(new Error("COM4 write failed"));
    await upload();
    checkFailedUpload();
    check(messages.includes("COM4 write failed"), "Write errors were hidden");

    // An unrelated interpreter may print prompts too. Continue cannot bypass detection.
    const decoder = new TextDecoder();
    const commands = [];
    let implementation = "circuitpython";
    let raw = false;
    port.write = (bytes, done) => {
        const command = decoder.decode(bytes);
        commands.push(command);
        if (command.endsWith("\x02")) {
            raw = false;
            port.data("\r\n>>> ");
        }
        if (command === "\r\x01" || (command === "\x04" && raw)) {
            raw = true;
            port.data("raw REPL; CTRL-B");
            port.data(" to exit\r\n>");
        } else if (command.includes("sys.implementation.name")) {
            port.data("OK" + implementation + "\r\n\x04\x04>");
        } else if (command.startsWith("p(w(")) {
            port.data("OK8\r\n\x04\x04>");
        } else if (command.startsWith("f")) {
            port.data("OK\x04\x04>");
        }
        done();
    };
    skipFirmwareUpgrade = true;
    await upload();
    checkFailedUpload(true);
    check(!commands.some(c => c.includes("open(")) && !skipFirmwareUpgrade,
        "Unverified interpreter received a file or kept the version bypass");

    // Reuse the same COM port on retry, with the raw prompt split across packets.
    implementation = "micropython";
    commands.length = 0;
    await upload();
    check(commands.includes('p(w("print(1)"))\x04') && commands.slice(-2).join("") === "\x02\x04",
        "Desktop upload did not write and start main.py");
    check(opens.length === 3 && messages.includes("Upload Successful"), "Retry did not reuse COM4");
    check(!firmwareDialogs.length, "Working MicroPython prompted an upgrade");
    messages.length = 0;

    // The legacy bootloader must identify itself before receiving a path.
    boardId = "ipst-wifi";
    boardReset = async () => port.data("wait upload\r\n");
    const bootCommands = [];
    port.write = (bytes, done) => {
        bootCommands.push(bytes[0]);
        if (bytes[0] === 0x1f) port.data("upload mode\r\n");
        if (bytes[0] === 0x01) port.data("Unrelated firmware\r\n");
        done();
    };
    await upload();
    checkFailedUpload(true);
    check(bootCommands.join(",") === "31,1", "Legacy upload sent a file before verifying firmware");

    // A classic ESP32 without the legacy handshake must still pass the REPL check.
    boardReset = async () => {};
    commands.length = 0;
    port.write = (bytes, done) => {
        commands.push(decoder.decode(bytes));
        port.data(">>> ");
        done();
    };
    await upload();
    checkFailedUpload(true);
    check(commands.includes("\x01") && !commands.some(c => c.includes("open(")), "Generic prompt accepted as raw REPL");

    // MSC also requires MicroPython, even when a matching drive is mounted.
    boardId = "pico-x";
    window.os = { platform: () => "win32" };
    window.path = { join: (...parts) => parts.join("/") };
    getMSCDrivesWindows = async () => [{ mounted: "MOCK", blocks: 4096 }];
    const files = [];
    window.writeFileAsync = async (...args) => files.push(args);
    await upload();
    checkFailedUpload(true);
    check(!files.length, "MSC wrote files before identifying the firmware");
    port.write = (bytes, done) => {
        if (bytes[0] === 4) port.data("MicroPython v1.28.0 on 2026-06-04; Pico-X with RP2350\r\n");
        port.data(">>> ");
        done();
    };
    await upload();
    check(files.length === 1 && files[0][1] === "print(1)" && !firmwareDialogs.length, "Valid MSC upload failed");

    window.dispatchEvent(new Event("beforeunload"));
    check(!port.isOpen, "Renderer reload did not release COM4");
}

app.whenReady().then(async () => {
    const win = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: false, backgroundThrottling: false } });
    await win.loadURL("about:blank");
    const read = name => fs.readFileSync(path.join(__dirname, "../microBlock-IDE/js", name), "utf8");
    const script = [
        read("jquery-3.5.1.min.js"),
        "window.isElectron = true;",
        'document.body.innerHTML = \'<button id="upload-program"></button>\';',
        read("serial.js"),
        "(" + checkConnections.toString() + ")().catch(error => error.stack || String(error))"
    ].join("\n");
    const timeout = setTimeout(() => {
        console.error("Serial connection checks timed out");
        app.exit(1);
    }, 10000);
    const error = await win.webContents.executeJavaScript(script);
    if (error) throw new Error(error);
    clearTimeout(timeout);
    console.log("Serial connection checks passed");
    app.exit(0);
}).catch(error => {
    console.error(error);
    app.exit(1);
});
