let serialPort = null;
let writer = null, reader = null;
let serialLastData = "";
let firmwareInput = null;
let serialOpenPromise = null;
let serialConnectionError = "";
let serialEventCleanup = null;
let serialRendererClosing = false;
let serialClosePromise = null;

const isEsp32C5Board = () => boards.find(board => board.id === boardId)?.firmware?.[0]?.cpu === "ESP32-C5";

function safeTerminalFit() {
    if (!term || !fitAddon) return false;

    const element = term.element;

    if (!element || !element.isConnected) return false;

    const rect = element.getBoundingClientRect();

    if (rect.width <= 0 || rect.height <= 0) {
        return false;
    }

    try {
        const dimensions = fitAddon.proposeDimensions();

        if (!dimensions) return false;

        const cols = dimensions.cols;
        const rows = dimensions.rows;

        if (
            !Number.isInteger(cols) ||
            !Number.isInteger(rows) ||
            cols <= 0 ||
            rows <= 0
        ) {
            return false;
        }

        if (term.cols !== cols || term.rows !== rows) {
            term.resize(cols, rows);
        }

        return true;

    } catch (error) {
        console.warn("[Terminal] Fit failed:", error);
        return false;
    }
}


// The terminal owns the open 115200-baud port. Lend its byte stream to
// esptool-js without trying to open a second connection or lock a second writer.
function firmwareSerialPort() {
    const port = serialPort;
    const output = writer;
    const signals = { dtr: false, rts: false };
    const send = action => new Promise((resolve, reject) => {
        action(error => error ? reject(error) : resolve());
    });
    return {
        getInfo: () => isElectron ? {} : port.getInfo(),
        async open() {
            this.readable = new ReadableStream({
                start(controller) { firmwareInput = controller; },
                cancel() { firmwareInput = null; }
            });
            this.writable = new WritableStream({
                write: async data => {
                    try {
                        if (serialPort !== port) throw new Error("Serial port disconnected");
                        if (isElectron) await send(done => port.write(Buffer.from(data), done));
                        else await output.write(data);
                    } catch (error) {
                        // A failed write leaves esptool's writer locked.
                        this.writable = null;
                        throw error;
                    }
                }
            });
        },
        setSignals(flags) {
            if (!isElectron) return port.setSignals(flags);
            if (flags.dataTerminalReady !== undefined) signals.dtr = flags.dataTerminalReady;
            if (flags.requestToSend !== undefined) signals.rts = flags.requestToSend;
            return send(done => port.set(signals, done));
        },
        async close() {
            firmwareInput = null;
            this.readable = this.writable = null;
        }
    };
}

const updateConnectionStatus = (state, portLabel) => {
    const statusText = {
        connected: "Connected",
        connecting: "Connecting",
        disconnected: "Disconnected"
    }[state] || "Disconnected";

    $("#connection-indicator")
        .removeClass("is-connected is-connecting is-disconnected")
        .addClass(`is-${state}`)
        .attr("aria-label", statusText)
        .attr("title", statusText);
    $("#port-name").text(portLabel || "DISCONNECT");
};

const updateFirmwareStatus = version => {
    const firmwareStatus = $("#firmware-version-status");
    if (version) {
        $("#firmware-version").text(String(version));
        firmwareStatus.show();
        return;
    }

    $("#firmware-version").text("");
    firmwareStatus.hide();
};

let RawREPLMode = false;

let microPythonIsReadyNextCommand = () => {
    return serialLastData.endsWith((!RawREPLMode) ? ">>> " : ">");
}

let serialConnectWeb = async () => {
    updateConnectionStatus("connecting", "CONNECTING");
    navigator.serial.ondisconnect = () => {
        NotifyW("Serial port disconnect");
        updateConnectionStatus("disconnected", "DISCONNECT");
        updateFirmwareStatus(null);
        statusLog("Serial port disconnect");
        $("#disconnect-device").hide();
        $("#connect-device").show();
        serialPort = null;
        if (dashboardIsReady) {
            dashboardWin.serialStatusUpdate("disconnect");
        }
        if (term) {
            term.dispose();
            term = null;
        }

        fitAddon = null;
    }

    try {
        serialPort = await navigator.serial.requestPort();
    } catch (e) {
        updateConnectionStatus("disconnected", "DISCONNECT");
        NotifyE("You haven't selected port.");
        console.log(e);
        return false;
    }

    try {
        await serialPort.open({ baudrate: 115200 });
    } catch (e) {
        if (e.toString().indexOf("Failed to read the 'baudRate' property") >= 0) { // New version of Google Chrome ?
            try {
                await serialPort.open({ baudRate: 115200 });
            } catch (e) {
                updateConnectionStatus("disconnected", "DISCONNECT");
                NotifyE("Can't open serial port, some program has used this port ?");
                console.log(e);
                serialPort = null;

                return false;
            }
        } else {
            updateConnectionStatus("disconnected", "DISCONNECT");
            NotifyE("Can't open serial port, some program has used this port ?");
            console.log("Error in try 2", e);
            serialPort = null;

            return false;
        }
    }

    NotifyS("Serial port connected");
    statusLog("Serial port connected");
    updateConnectionStatus("connected", "CONNECTED");
    if (dashboardIsReady) {
        dashboardWin.serialStatusUpdate("connected");
    }

    writer = serialPort.writable.getWriter();
    // reader = serialPort.readable.getReader();

    term = new Terminal();
    fitAddon = new FitAddon.FitAddon();
    term.loadAddon(fitAddon);
    term.open($("#terminal > section")[0]);
    if (typeof globalThis.resetTerminalLog === "function") globalThis.resetTerminalLog();
    requestAnimationFrame(() => {
        safeTerminalFit();
    });

    serialPort.readable.pipeTo(new WritableStream({
        write(chunk) {
            if (firmwareInput) return firmwareInput.enqueue(chunk);
            if (!firmwareUpdateMode) {
                let terminalText = "";
                for (let key of chunk) {
                    terminalText += String.fromCharCode(key);
                }
                if (typeof globalThis.appendTerminalOutput === "function") {
                    globalThis.appendTerminalOutput(terminalText);
                } else {
                    term.write(terminalText);
                }
                serialLastData += terminalText;
                if (serialLastData.length > 300) {
                    serialLastData = serialLastData.substring(serialLastData.length - 300, serialLastData.length);
                }
                if (dashboardIsReady) {
                    dashboardWin.streamDataIn(chunk);
                }
            } else {
                inputBuffer = inputBuffer.concat(Array.from(chunk));
                console.log(inputBuffer);
            }
        }
    }));

    term.onData((data) => {
        writeSerial(data);
    });

    $("#disconnect-device").show();
    $("#connect-device").hide();

    return true;
}

let showPortSelect = async () => {
    const ports = await serialAPI.list();
    return new Promise((resolve, reject) => {
        $("#port-list").html("");
        for (let port of ports) {
            $("#port-list").append(`<li data-port="${port.path}"><i class="fab fa-usb"></i> ${port.path} - ${port.manufacturer}</li>`);
        }

        $("#port-list > li").click(function () {
            $("#port-list > li").removeClass("active");
            $(this).addClass("active");
        });

        $("#port-select-button").off("click.serial").on("click.serial", function () {
            let select_port = $("#port-list > li.active").attr("data-port");
            if (select_port) {
                resolve(select_port);
            } else {
                reject("not_select");
            }
            $("#port-select-dialog").hide();
        });

        $("#port-select-dialog .close-btn").off("click.serial").on("click.serial", () => {
            reject("cancle");
            $("#port-select-dialog").hide();
        });

        $("#port-select-dialog").show();
    });
}

// A toolbar action can arrive while the auto-connect timer is opening the port.
// Share that attempt and only publish a port once Windows has accepted it.

function serialConnectElectron(portName = "", autoConnect = false) {
    if (serialRendererClosing) {
        return Promise.resolve(false);
    }

    if (serialOpenPromise) return serialOpenPromise;
    if (serialPort) return Promise.resolve(true);

    serialOpenPromise = openElectronSerialPort(portName, autoConnect)
        .finally(() => {
            serialOpenPromise = null;
        });

    return serialOpenPromise;
}


async function openElectronSerialPort(portName, autoConnect) {
    updateConnectionStatus("connecting", "CONNECTING");
    if (!portName) {
        try {
            portName = await showPortSelect();
        } catch (e) {
            updateConnectionStatus("disconnected", "DISCONNECT");
            serialConnectionError = "No serial port selected";
            if (!uploadProgramIsRunning) NotifyE(serialConnectionError);
            return false;
        }
    }

    let port;
    try {
        await new Promise((resolve, reject) => {
            port = new serialAPI(portName, { baudRate: 115200 }, err => {
                if (err) reject(err);
                else resolve();
            });
        });
    } catch (e) {
        updateConnectionStatus("disconnected", "DISCONNECT");
        const message = /access denied|busy|permission denied/i.test(e.message || e)
            ? `${portName} is busy or access was denied. Close other serial monitors and retry.`
            : `Cannot open ${portName}. ${e.message || e}`;
        if (!autoConnect && !uploadProgramIsRunning) NotifyE(message);
        if (message !== serialConnectionError) {
            console.warn(message);
            statusLog(message);
        }
        serialConnectionError = message;
        return false;
    }

    serialPort = port;
    serialConnectionError = "";
    serialLastData = "";
    RawREPLMode = false;
    NotifyS("Serial port connected");
    statusLog("Serial port connected");
    updateConnectionStatus("connected", `CONNECTED (${portName})`);
    const win = sharedObj.dashboardWin;

    if (win && !win.isDestroyed() &&
        !win.webContents.isDestroyed()) {
        win.webContents.send("serial-status", "connected");
    }

    // Leave BOOT and EN released on the IPST-WiFi 5 USB-to-UART bridge.
    const asserted = !isEsp32C5Board();
    port.set({ dtr: asserted, rts: asserted });
    const onSerialClose = () => {
        if (serialRendererClosing || serialPort !== port) return;

        if (serialEventCleanup) {
            serialEventCleanup();
            serialEventCleanup = null;
        }

        serialPort = null;
        firmwareInput = null;

        NotifyW("Serial port disconnect");
        updateConnectionStatus("disconnected", "DISCONNECT");
        updateFirmwareStatus(null);

        $("#disconnect-device").hide();
        $("#connect-device").show();

        const win = sharedObj.dashboardWin;

        if (win && !win.isDestroyed() &&
            !win.webContents.isDestroyed()) {
            win.webContents.send("serial-status", "disconnect");
        }

        if (term) {
            term.dispose();
            term = null;
        }

        fitAddon = null;
    };

    port.on("close", onSerialClose);

    term = new Terminal();
    fitAddon = new FitAddon.FitAddon();
    term.loadAddon(fitAddon);
    term.open($("#terminal > section")[0]);
    if (typeof globalThis.resetTerminalLog === "function") globalThis.resetTerminalLog();
    requestAnimationFrame(() => {
        safeTerminalFit();
    });

    const onSerialData = (chunk) => {
        if (serialRendererClosing || serialPort !== port) return;
        if (firmwareInput) return firmwareInput.enqueue(new Uint8Array(chunk));
        if (!firmwareUpdateMode) {
            if (typeof globalThis.appendTerminalOutput === "function") {
                globalThis.appendTerminalOutput(chunk.toString());
            } else {
                term.write(chunk);
            }
            serialLastData += chunk;
            if (serialLastData.length > 300) {
                serialLastData = serialLastData.substring(serialLastData.length - 300, serialLastData.length);
            }
            const win = sharedObj.dashboardWin;

            if (win && !win.isDestroyed() &&
                !win.webContents.isDestroyed()) {
                win.webContents.send("serial-data-in", chunk);
            }
        } else {
            inputBuffer = inputBuffer.concat(Array.from(chunk));
        }
    };

    port.on("data", onSerialData);

    serialEventCleanup = () => {
        port.removeListener("close", onSerialClose);
        port.removeListener("data", onSerialData);
    };

    term.onData((data) => {
        writeSerial(data);
    });

    $("#disconnect-device").show();
    $("#connect-device").hide();

    skipFirmwareUpgrade = false;

    return true;
}

// The native SerialPort lives in the main process and can outlive a page reload.

async function closeSerialBeforeReload() {
    if (serialClosePromise) return serialClosePromise;

    serialRendererClosing = true;
    autoConnectFlag = false;

    serialClosePromise = (async () => {
        if (serialOpenPromise) {
            await serialOpenPromise.catch(() => { });
        }

        const port = serialPort;

        if (serialEventCleanup) {
            serialEventCleanup();
            serialEventCleanup = null;
        }

        firmwareInput = null;

        if (port && port.isOpen) {
            await new Promise((resolve, reject) => {
                port.close(error => {
                    if (error) {
                        reject(error);
                    } else {
                        console.log("[Serial] Port closed");
                        resolve();
                    }
                });
            });
        }

        serialPort = null;
        serialLastData = "";
        RawREPLMode = false;

    })().finally(() => {
        serialClosePromise = null;
    });

    return serialClosePromise;
}

async function reloadApplication() {
    if (serialRendererClosing) return;

    try {
        await closeSerialBeforeReload();

        remote.getCurrentWebContents().reloadIgnoringCache();

    } catch (error) {
        console.error("[Serial] Reload failed:", error);
        serialRendererClosing = false;
    }
}

if (isElectron) {
    window.addEventListener("keydown", event => {
        const isReload =
            event.key === "F5" ||
            ((event.ctrlKey || event.metaKey) &&
                event.key.toLowerCase() === "r");

        if (isReload) {
            event.preventDefault();
            event.stopPropagation();

            if (!serialRendererClosing) {
                reloadApplication();
            }
        }
    }, true);

    window.addEventListener("beforeunload", () => {
        if (serialRendererClosing) return;

        serialRendererClosing = true;
        autoConnectFlag = false;

        if (serialPort && serialPort.isOpen) {
            serialPort.close(error => {
                if (error) {
                    console.warn("[Serial] Cleanup failed:", error);
                }
            });
        }
    });
}


    let serialConnect = () => {
        uploadFileLog = {};
        return (!isElectron) ? serialConnectWeb() : serialConnectElectron()
    };

    let boardReset = (enterToBootMode) => { // Hard-reset
        if (typeof enterToBootMode === "undefined") {
            enterToBootMode = false;
        }

        return new Promise(async resolve => {
            if (!enterToBootMode) {
                if (!isElectron) { // Web
                    await serialPort.setSignals({ // EN = 1, BOOT = 1
                        dataTerminalReady: true,
                        requestToSend: true
                    });
                    await serialPort.setSignals({ // EN = 0, BOOT = 1
                        dataTerminalReady: false,
                        requestToSend: true
                    });
                    await serialPort.setSignals({ // EN = 1, BOOT = 1
                        dataTerminalReady: true,
                        requestToSend: true
                    });
                    resolve();
                } else { // Electron
                    serialPort.set({ // EN = 1, BOOT = 1
                        dtr: true,
                        rts: true
                    }, () =>
                        serialPort.set({ // EN = 0, BOOT = 1
                            dtr: false,
                            rts: true
                        }, async () => {
                            await sleep(50);
                            serialPort.set({ // EN = 1, BOOT = 1
                                dtr: true,
                                rts: true
                            }, resolve)
                        })
                    );
                }
            } else {
                if (!isElectron) { // Web
                    await serialPort.setSignals({ // EN = 1, BOOT = 0
                        dataTerminalReady: 0,
                        requestToSend: 1
                    });
                    await sleep(50);
                    await serialPort.setSignals({ // EN = 0, BOOT = 1
                        dataTerminalReady: 1,
                        requestToSend: 0
                    });
                    await sleep(500);
                    await serialPort.setSignals({ // EN = 1, BOOT = 1
                        dataTerminalReady: 0,
                        requestToSend: 0
                    });
                    await sleep(100);
                    resolve();
                } else { // Electron
                    console.log("Try to BOOT mode");
                    serialPort.set({ // EN = 1, BOOT = 0
                        dtr: 0,
                        rts: 1
                    }, async () => {
                        await sleep(300);
                        serialPort.set({ // EN = 0, BOOT = 1
                            dtr: 1,
                            rts: 0
                        }, async () => {
                            // await sleep(50);
                            serialPort.set({ // EN = 1, BOOT = 1
                                dtr: 0,
                                rts: 0
                            }, resolve)
                        });
                    });
                }
            }
        });
    }

    class UploadOnBoot {
        constructor() {

        }

        async start() {
            serialLastData = "";
            await boardReset();
            if (!await this.checkEndWith("wait upload\r\n", 50, 50)) {
                throw "wait upload keyword timeout, only can use old method ?";
            }

            serialLastData = "";
            await writeSerialBytes([0x1F, 0xF1, 0xFF]); // Sync bytes
            if (!await this.checkEndWith("upload mode\r\n", 100, 30)) {
                throw "Send sync bytes fail";
            }
        }

        async getFirmwareInfo() {
            serialLastData = "";
            await this.sendCmd(0x01);
            if (!await this.checkEndWith("\r\n", 50, 30)) {
                throw "Device not respond";
            }

            let checkVersion = /MicroPython\s+([^\s]+)\s+on\s+([0-9\-]+);\s?(.+)\s+with\s+([^\s]+)$/m.exec(serialLastData);
            if (!checkVersion) {
                throw "Check version fail";
            }

            return {
                version: checkVersion[1],
                date: checkVersion[2],
                board: checkVersion[3],
                cpu: checkVersion[4]
            };
        }

        async upload(fileName, content) {
            if (content.length == 0) {
                content = "#No Code";
            }

            serialLastData = "";
            await this.sendCmd(0x10, fileName);
            if (!await this.checkEndWith(`set path to ${fileName}\r\n`, 50, 20)) {
                throw "Set path fail !";
            }

            for (const chunkContent of content.match(/.{1,10000}/gs)) {
                serialLastData = "";
                await this.sendCmd(0x11, chunkContent);
                if (!await this.checkEndWith("write end\r\n", 50, 100)) {
                    throw "Error, write file fail !";
                }
            }
        }

        async end() {
            serialLastData = "";
            await this.sendCmd(0xFF);
            if (!await this.checkIndexOf("exit upload mode\r\n", 50, 50)) {
                throw "exit upload mode fail";
            }
        }

        async sendCmd(cmd, data) {
            let encodeData = new TextEncoder("utf-8").encode(data);
            let content = [];
            content.push(cmd);
            if (typeof data !== "undefined") {
                content.push((encodeData.length >> 8) & 0xFF);
                content.push(encodeData.length & 0xFF);
                content = content.concat(Array.from(encodeData));
                let dataSum = 0;
                for (let index = 0; index < encodeData.length; index++) {
                    dataSum += encodeData[index];
                    dataSum = dataSum & 0xFF;
                }
                content.push(dataSum);
            }
            await writeSerialBytes(content);
        }

        async checkEndWith(str, delay = 100, max_try = 10) {
            let okFlag = false;
            for (let i = 0; i < max_try; i++) {
                await sleep(delay);
                if (serialLastData.endsWith(str)) {
                    okFlag = true;
                    break;
                }
            }
            return okFlag;
        }

        async checkIndexOf(str, stop = 100, max_try = 10) {
            let okFlag = false;
            for (let i = 0; i < max_try; i++) {
                await sleep(stop);
                if (serialLastData.indexOf(str) >= 0) {
                    okFlag = true;
                    break;
                }
            }
            return okFlag;
        }
    };

    class UploadViaREPL {
        constructor() {
            RawREPLMode = false;
            this.isC5 = isEsp32C5Board();
            this.rawPrompt = /raw REPL; CTRL-B to exit\r?\n>\s*$/;
        }

        async waitForPrompt(pattern, attempts) {
            for (let i = 0; i < attempts; i++) {
                if (!serialPort) throw new Error("Serial port disconnected");
                if (pattern.test(serialLastData)) return true;
                await sleep(50);
            }
            return false;
        }

        async enterC5RawREPL() {
            for (let attempt = 0; attempt < 3; attempt++) {
                if (attempt === 1) {
                    // Pulse EN with BOOT released once if a running program or the
                    // ROM downloader ignores the first interrupt.
                    const bridge = firmwareSerialPort();
                    await bridge.setSignals({ dataTerminalReady: false, requestToSend: true });
                    await sleep(100);
                    await bridge.setSignals({ dataTerminalReady: false, requestToSend: false });
                    await sleep(500);
                }
                await writeSerial("\r\x03\x03"); // Interrupt main.py
                await sleep(80);
                serialLastData = "";
                await writeSerial("\r\x02"); // Request the MicroPython version banner
                await sleep(80);
                await writeSerial("\r\x01"); // Enter raw REPL
                if (await this.waitForPrompt(this.rawPrompt, 20)) return;
            }
            throw new Error(`MicroPython did not respond on ${serialPort?.path || "the serial port"}. Check the board and USB connection.`);
        }

        async interruptProgram() {
            if (!serialLastData.endsWith(">>>") && serialLastData.endsWith(">")) { // Raw REPL mode ?
                serialLastData = "";
                RawREPLMode = true;
                await this.sendByteLoopWaitNextCommand(2, 100, 5); // Ctrl + B, Exit Raw REPL
            }
            RawREPLMode = false;

            serialLastData = "";
            if (!await this.sendByteLoopWaitNextCommand(3, 100, 100)) { // Ctrl + C
                throw "Access to MicroPython error";
            }

            serialLastData = "";
            await writeSerialByte(4); // Soft reset
            await sleep(300);

            // serialLastData = "";
            if (!await this.sendByteLoopWaitNextCommand(3, 100, 100)) { // Ctrl + C
                throw "Exit main program error";
            }
        }

        async start() {
            if (this.isC5) {
                await this.enterC5RawREPL();
            } else {
                await this.interruptProgram();
            }
            let checkVersion = /MicroPython\s+([^\s]+)\s+on\s+([0-9\-]+);\s?(.+)\s+with\s+([^\s]+)$/m.exec(serialLastData);
            if (checkVersion) {
                this.firmwareInfo = {
                    version: checkVersion[1],
                    date: checkVersion[2],
                    board: checkVersion[3],
                    cpu: checkVersion[4]
                };
            }

            if (this.isC5) {
                // Soft reset inside raw REPL to avoid running the previous main.py.
                serialLastData = "";
                await writeSerialByte(4);
                if (!await this.waitForPrompt(this.rawPrompt, 100)) {
                    throw new Error("MicroPython did not return to raw REPL after reset");
                }
            }
            RawREPLMode = true;
            if (!this.isC5 && !await this.sendByteLoopWaitNextCommand(1, 50, 100)) { // Ctrl + A, Enter to Raw REPL
                throw "Enter to Raw REPL fail";
            }
        }

        async getFirmwareInfo() {
            return this.firmwareInfo;
        }

        async upload(fileName, content) {
            if (content.length == 0) {
                content = "#No Code";
            }

            let board = boards.find(board => board.id === boardId);
            const chipId = board?.chip || "ESP32";

            let firstWriteFlag = true;
            serialLastData = "";
            let chunkContent1Array = [];
            if (chipId === "ESP32") {
                chunkContent1Array = content.match(/.{1,500}/gs);
            } else if (chipId.indexOf("RP2") >= 0) {
                chunkContent1Array = content.match(/.{1,2048}/gs);
            }
            for (const chunkContent1 of chunkContent1Array) {
                serialLastData = "";
                if (!await this.sendLineLoopWaitMatch(`f = open("${fileName}", "${firstWriteFlag ? 'w' : 'a'}");w=f.write;p=print`, /OK[^>]*>$/gm, isElectron ? 50 : 100, 20)) {
                    throw `open file ${fileName} fail !`;
                }

                if (chipId === "ESP32") {
                    for (const chunkContent2 of chunkContent1.match(/.{1,100}/gs)) {
                        serialLastData = "";
                        if (!await this.sendLineLoopWaitMatch(`p(w(${JSON.stringify(chunkContent2).replace(/[\u007F-\uFFFF]/g, chr => "\\u" + ("0000" + chr.charCodeAt(0).toString(16)).substr(-4))}))`, /OK[0-9]{1,3}[^>]*>/gm, isElectron ? 50 : 100, 20)) {
                            throw `write ${chunkContent2.length} fail !`
                        }

                        let n = /OK([0-9]{1,3})[^>]*>/gm.exec(serialLastData);
                        if (!n) {
                            throw "Match fail";
                        }

                        let cUTF8 = chunkContent2.match(/[\u007F-\uFFFF]/g);
                        let sendN = chunkContent2.length + (cUTF8 ? cUTF8.length * 2 : 0);
                        if (+n[1] !== sendN) {
                            throw `Data lost ? Send: ${sendN}, Ros: ${+n[1]}`;
                        }
                    }
                } else if (chipId.indexOf("RP2") >= 0) {
                    serialLastData = "";
                    if (!await this.sendLineLoopWaitMatch(`p(w(${JSON.stringify(chunkContent1).replace(/[\u007F-\uFFFF]/g, chr => "\\u" + ("0000" + chr.charCodeAt(0).toString(16)).substr(-4))}))`, /OK[0-9]{1,3}[^>]*>/gm, isElectron ? 50 : 100, 20)) {
                        throw `write ${chunkContent1.length} fail !`
                    }

                    let n = /OK([0-9]{1,4})[^>]*>/gm.exec(serialLastData);
                    if (!n) {
                        throw "Match fail";
                    }

                    let cUTF8 = chunkContent1.match(/[\u007F-\uFFFF]/g);
                    let sendN = chunkContent1.length + (cUTF8 ? cUTF8.length * 2 : 0);
                    if (+n[1] !== sendN) {
                        throw `Data lost ? Send: ${sendN}, Ros: ${+n[1]}`;
                    }
                }

                serialLastData = "";
                if (!await this.sendLineLoopWaitMatch(`f.close()`, /OK[^>]*>$/gm, isElectron ? 300 : 500, 20)) {
                    throw `close file ${fileName} fail !`;
                }

                firstWriteFlag = false;

            }
        }

        async end() {
            serialLastData = "";
            await writeSerialByte(2); // Ctrl + B, Exit from Raw REPL

            RawREPLMode = false;

            let board = boards.find(board => board.id === boardId);
            if (this.isC5 && !await this.waitForPrompt(/>>>\s*$/, 40)) {
                throw new Error("MicroPython did not exit raw REPL");
            }
            if (this.isC5 || board?.chip.indexOf("RP2") >= 0) {
                await writeSerialByte(4); // Soft reset
                await sleep(300);
            } else {
                await this.writeSerialNewLine(`exec(open("main.py", "r").read(),globals())`);
            }
        }

        async sendByteLoopWaitNextCommand(data, delay = 100, max_try = 5) {
            let okFlag = false;
            for (let i = 0; i < max_try; i++) {
                await writeSerialByte(data);
                await sleep(delay);
                if (microPythonIsReadyNextCommand()) {
                    okFlag = true;
                    break;
                }

            }
            return okFlag;
        }

        async sendLineLoopWaitMatch(line, regex, delay = 100, max_try = 5) {
            await this.writeSerialNewLine(line);
            let okFlag = false;
            for (let i = 0; i < max_try; i++) {
                await sleep(delay);
                if (serialLastData.match(regex)) {
                    okFlag = true;
                    break;
                }
            }
            return okFlag;
        }

        writeSerialNewLine(text) {
            return writeSerial(text + ((!RawREPLMode) ? "\r\n" : "\x04"));
        }
    };
    let getMSCDrivesWindows = async () => {
        return await new Promise((resolve) => {
            let stdout = "";
            let stderr = "";

            const psCommand =
                'Get-CimInstance Win32_LogicalDisk | Select-Object DeviceID,VolumeName,Size | ConvertTo-Csv -NoTypeInformation';

            const ps = spawn(
                "powershell.exe",
                [
                    "-NoProfile",
                    "-ExecutionPolicy",
                    "Bypass",
                    "-Command",
                    psCommand
                ],
                { shell: false }
            );

            ps.stdout.on("data", (data) => {
                stdout += data.toString();
            });

            ps.stderr.on("data", (data) => {
                stderr += data.toString();
            });

            ps.on("error", (err) => {
                console.error("powershell spawn error:", err);
                resolve([]);
            });

            ps.on("exit", () => {
                if (stderr.trim()) {
                    console.log("powershell stderr:", stderr);
                }

                try {
                    const lines = stdout
                        .split(/\r?\n/)
                        .map(line => line.trim())
                        .filter(Boolean);

                    const info = [];

                    for (let i = 1; i < lines.length; i++) {
                        const parts = lines[i]
                            .split('","')
                            .map(s => s.replace(/^"|"$/g, ""));

                        const deviceID = parts[0] || "";
                        const volumeName = parts[1] || "";
                        const size = parts[2] || "";

                        if (deviceID) {
                            info.push({
                                mounted: deviceID + "\\",
                                volumeName,
                                blocks: Number(size) || 0
                            });
                        }
                    }

                    resolve(info);
                } catch (e) {
                    console.error("parse powershell error:", e);
                    resolve([]);
                }
            });
        });
    };

    class UploadViaMSC {
        constructor() {
            RawREPLMode = false;
            this.mount = null;
        }

        async start() {
            if (!serialLastData.endsWith(">>>") && serialLastData.endsWith(">")) { // Raw REPL mode ?
                serialLastData = "";
                RawREPLMode = true;
                await this.sendByteLoopWaitNextCommand(2, 100, 5); // Ctrl + B, Exit Raw REPL
            }
            RawREPLMode = false;
            11

            serialLastData = "";
            if (!await this.sendByteLoopWaitNextCommand(3, 100, 100)) { // Ctrl + C
                throw "Access to MicroPython error";
            }

            serialLastData = "";
            await writeSerialByte(4); // Soft reset
            await sleep(300);

            if (!await this.sendByteLoopWaitNextCommand(3, 100, 100)) { // Ctrl + C
                throw "Exit main program error";
            }

            let checkVersion = /MicroPython\s+([^\s]+)\s+on\s+([0-9\-]+);\s?(.+)\s+with\s+([^\s]+)$/m.exec(serialLastData);
            if (checkVersion) {
                this.firmwareInfo = {
                    version: checkVersion[1],
                    date: checkVersion[2],
                    board: checkVersion[3],
                    cpu: checkVersion[4]
                };
            }

            const platform = os.platform();

            let drives = [];
            if (platform === "win32") {
                drives = await getMSCDrivesWindows();
            } else if (platform === "linux" || platform === "darwin") {
                throw `MSC not support in linux and darwin !`;

                drives = await (new Promise((resolve, reject) => {
                    let stdout = "";

                    const df_h = spawn("df -a", [], { shell: true });

                    df_h.stdout.on("data", (data) => {
                        stdout = data.toString();
                    });

                    df_h.stderr.on("data", (data) => {
                    });

                    df_h.on("exit", (code) => {
                        const info = stdout.split("\n")
                            .filter(a => a.startsWith("/dev"))
                            .map(a => a.split(" ").filter(a => a.length !== 0))
                            .map(a => ({
                                filesystem: a[0],
                                blocks: +a[1] * 1024,
                                mounted: a[5],
                            }));
                        resolve(info);
                    });
                }))
            }

            console.log("All drive:", drives);

            const board = boards.find(board => board.id === boardId);

            let RP2DriveInfo = drives.find(a => a.blocks === board.mscSize);

            if (!RP2DriveInfo) {
                RP2DriveInfo = drives.find(a => {
                    const label = (a.volumeName || "").toUpperCase();
                    return label === "RPI-RP2" || label === "BOOTSEL";
                });
            }

            if (!RP2DriveInfo) {
                RP2DriveInfo = drives.find(a => {
                    try {
                        return nodeFS.existsSync(path.join(a.mounted, "INFO_UF2.TXT"));
                    } catch (e) {
                        return false;
                    }
                });
            }

            if (!RP2DriveInfo) {
                throw `MSC drive not found !`;
            }

            this.mount = RP2DriveInfo.mounted;
        }

        async getFirmwareInfo() {
            return this.firmwareInfo;
        }

        async upload(fileName, content) {
            if (content.length == 0) {
                content = "#No Code";
            }

            await writeFileAsync(path.join(this.mount, "/", fileName), content);
            // await sleep(50);
        }

        async end() {
            if (os.platform() === "linux") {
                await sleep(2000);
            }
            await writeSerialByte(4); // Soft reset
            await sleep(300);
        }

        async sendByteLoopWaitNextCommand(data, delay = 100, max_try = 5) {
            let okFlag = false;
            for (let i = 0; i < max_try; i++) {
                await writeSerialByte(data);
                await sleep(delay);
                if (microPythonIsReadyNextCommand()) {
                    okFlag = true;
                    break;
                }

            }
            return okFlag;
        }

        async sendLineLoopWaitMatch(line, regex, delay = 100, max_try = 5) {
            await this.writeSerialNewLine(line);
            let okFlag = false;
            for (let i = 0; i < max_try; i++) {
                await sleep(delay);
                if (serialLastData.match(regex)) {
                    okFlag = true;
                    break;
                }
            }
            return okFlag;
        }

        writeSerialNewLine(text) {
            writeSerial(text + ((!RawREPLMode) ? "\r\n" : "\x04"));
        }
    };

    const xmlToCode = xml_text => {
        const work_div = document.createElement("div");
        document.querySelector("body").appendChild(work_div);
        const tmp_workspace = Blockly.inject(work_div, {
            media: "blockly/media/",
            sounds: false
        });

        try {
            Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(xml_text), tmp_workspace);
            const { isArduinoPlatform } = boards.find(board => board.id === boardId);
            return (!isArduinoPlatform) ? Blockly.Python.workspaceToCode(tmp_workspace) : Blockly.JavaScript.workspaceToCode(tmp_workspace);
        } finally {
            tmp_workspace.dispose();
            work_div.remove();
        }
    }

    let realDeviceUploadFlow = async (code) => {
        if (!serialPort) {
            if (!await serialConnect()) {
                throw new Error(serialConnectionError || "Serial connection cancelled");
            }
            await sleep(300);
        }

        let filesUpload = [];

        let uploadModuleList = findIncludeModuleNameInCode(code);

        // console.log(uploadModuleList);

        if (uploadModuleList.length > 0) {
            for (const extensionId of fs.ls("/extension")) {
                for (const filePath of fs.walk(`/extension/${extensionId}/modules`)) {
                    let fileName = filePath.replace(/^\//gm, "");
                    if (fileName.endsWith(".py") || fileName.endsWith(".mpy")) {
                        if (uploadModuleList.indexOf(fileName.replace(/\..+$/, "")) >= 0) {
                            filesUpload.push({
                                file: filePath.replace(/^.*[\\\/]/, ''),
                                content: fs.read(`/extension/${extensionId}/modules/${fileName}`)
                            });
                        }
                    }
                }
            }

            if (isElectron) {
                let extensionDir = sharedObj.extensionDir;
                for (const extensionId of nodeFS.ls(extensionDir)) {
                    for (const filePath of (await nodeFS.walk(`${extensionDir}/${extensionId}/modules`))) {
                        let fileName = path.basename(filePath);
                        if (fileName.endsWith(".py") || fileName.endsWith(".mpy")) {
                            if (uploadModuleList.indexOf(fileName.replace(/\..+$/, "")) >= 0) {
                                filesUpload.push({
                                    file: filePath.replace(/^.*[\\\/]/, ''),
                                    content: (await readFileAsync(filePath)).toString()
                                });
                            }
                        }
                    }
                }
            }

            for (const fileName of fs.ls("/")) {
                if ((fileName === "main.py") || (fileName === "main.xml")) { // Skip main file
                    continue;
                }

                if (uploadModuleList.indexOf(fileName.replace(/\..+$/, "")) >= 0) {
                    if (fileName.endsWith(".py") || fileName.endsWith(".mpy")) {
                        filesUpload.push({
                            file: fileName.replace(/^.*[\\\/]/, ''),
                            content: fs.read(`/${fileName}`)
                        });
                    } else if (fileName.endsWith(".xml")) {
                        const code = xmlToCode(fs.read(`/${fileName}`));

                        filesUpload.push({
                            file: fileName.replace(/^.*[\\\/]/, '').replace(".xml", ".py"),
                            content: code
                        });
                    }
                }
            }
        }

        filesUpload = filesUpload.concat(extra_files);
        filesUpload.push({
            file: "main.py",
            content: code
        });

        console.log(filesUpload);

        try {
            let method;

            const enterToREPL = async () => {
                method = new UploadViaREPL();
                try {
                    await method.start();
                } catch (e) {
                    if (!isEsp32C5Board() && typeof globalThis.firmwareUpgradeFlow === "function") {
                        globalThis.firmwareUpgradeFlow();
                    }
                    throw e;
                }
            };

            let board = boards.find(board => board.id === boardId);
            if (board.uploadMode && board.uploadMode === "REPL") {
                await enterToREPL();
            } else if (board.uploadMode && board.uploadMode === "MSC") {
                method = new UploadViaMSC();
                try {
                    await method.start();
                } catch (e) {
                    console.warn(e);
                    NotifyW("Switch to upload via RawREPL [RECOMMENDED Upgrade firmware]");
                    await enterToREPL();
                }
            } else {
                method = new UploadOnBoot();

                try {
                    await method.start();
                } catch (e) {
                    console.warn(e);
                    NotifyW("Switch to upload via RawREPL [RECOMMENDED Upgrade firmware]");
                    await enterToREPL();
                }
            }

            // Continue bypasses the firmware check for this upload only.
            if (skipFirmwareUpgrade) {
                skipFirmwareUpgrade = false;
            } else if (boardId) {
                const info = await method.getFirmwareInfo();
                updateFirmwareStatus(info && info.version);
                const firmware = board.firmware[0];
                if (info && firmware?.version && firmware.version !== info.version &&
                    Date.parse(info.date) < Date.parse(firmware.date)) {
                    if ((isElectron || firmware.cpu === "ESP32-C5") && typeof globalThis.firmwareUpgradeFlow === "function") {
                        globalThis.firmwareUpgradeFlow();
                    }
                    throw "Upload fail: MicroPython firmware is out of date";
                }
            }

            for (let a of filesUpload) {
                statusLog(`Uploading ${a.file}`);
                await method.upload(a.file, a.content);
            }

            await method.end();
            delete method;
        } catch (e) {
            throw e;
        }
    }

    let uploadProgramIsRunning = false;

    function setUploadButtonBusy(isBusy) {
        const uploadButton = $("#upload-program");

        if (isBusy) {
            uploadButton.addClass("loading");
            uploadButton.prop("disabled", true);
            uploadButton.attr("aria-disabled", "true");
            return;
        }

        uploadButton.removeClass("loading");
        uploadButton.prop("disabled", false);
        uploadButton.removeAttr("disabled");
        uploadButton.removeAttr("aria-disabled");
    }

    $("#upload-program").click(async function () {
        if (uploadProgramIsRunning) {
            return;
        }

        uploadProgramIsRunning = true;
        setUploadButtonBusy(true);

        statusLog("Start Upload");
        t0 = (new Date()).getTime();

        let isArduinoPlatform = false;

        try {
            let code;
            extra_files = [];
            const file_list = fs.ls("/");
            if (file_list.indexOf("main.xml") >= 0) {
                code = xmlToCode(fs.read(`/main.xml`));
            } else if (file_list.indexOf("main.py") >= 0) {
                code = fs.read(`/main.py`);
            } else {
                code = "";
            }

            console.log(code);

            const currentBoard = boards.find(board => board.id === boardId);
            if (!currentBoard) {
                throw `Board not found: ${boardId}`;
            }

            isArduinoPlatform = !!currentBoard.isArduinoPlatform;

            if (isArduinoPlatform) {
                // $("#upload-console-log").html("");
                if (+localStorage.getItem("show-console-upload") !== -1) {
                    $("#arduino-console-dialog .title").text("Uploading...");
                    ShowDialog($("#arduino-console-dialog"));
                }
                arduinoConsoleTerm.clear();
            }

            if (!isArduinoPlatform) {
                if (deviceMode === MODE_REAL_DEVICE) {
                    await realDeviceUploadFlow(code);
                } else if (deviceMode === MODE_SIMULATOR) {
                    let simSystem = domSimulatorIframe.contentWindow.simSystem;
                    if (simSystem) {
                        simSystem.runCode(code);
                    } else {
                        console.warn("Connect to domSimulatorIframe error");
                    }
                }
            } else {
                await arduino_upload(code);
                // $("#upload-log-dialog .close-dialog").click();
            }

            timeDiff = (new Date()).getTime() - t0;
            console.log("Time:", timeDiff, "ms");
            NotifyS("Upload Successful");
            statusLog(`Upload successful with ${timeDiff} mS`);

            if (isArduinoPlatform) {
                $("#arduino-console-dialog .title").text("Upload Successful");
            }
        } catch (e) {
            $("#upload-log-dialog .title").text("Upload Fail");
            NotifyE(!isArduinoPlatform && e instanceof Error ? e.message : "Upload Fail !");
            statusLog(`Upload fail because ${e}`);
            console.warn(e);

            if (isArduinoPlatform) {
                ShowDialog($("#arduino-console-dialog")); // show upload dialog
                $("#arduino-console-dialog .title").text("Upload Fail");
            }
        } finally {
            setUploadButtonBusy(false);
            uploadProgramIsRunning = false;
        }
    });


    function writeElectronSerial(bytes) {
        return new Promise((resolve, reject) => {
            if (!serialPort || serialPort.isOpen === false) {
                reject(new Error("Serial port disconnected"));
                return;
            }
            serialPort.write(bytes, error => error ? reject(error) : resolve());
        });
    }

    async function writeSerial(text) {
        if (isElectron) return writeElectronSerial(Buffer.from(text, "binary"));
        return writer.write(new TextEncoder().encode(text));
    }

    async function writeSerialByte(data) {
        if (isElectron) return writeElectronSerial(Buffer.from([data]));
        return writer.write(new Uint8Array([data]));
    }

    async function writeSerialBytes(data) {
        if (!isElectron) {
            await writer.write(new Uint8Array(data));
        } else {
            let b = Buffer.from(data);
            let writeSize = 0;
            while (writeSize < b.length) {
                const len = Math.min(1024, b.length - writeSize);
                const block = b.slice(writeSize, writeSize + len);
                await writeElectronSerial(block);
                writeSize += len;
            }
        }
    }

    let sleep = (time) => {
        return new Promise((resolve, reject) => {
            setTimeout(resolve, time);
        });
    }

    let moduleBuiltIn = [
        "framebuf", "ucryptolib", "urandom",
        "_boot", "gc", "uctypes", "ure",
        "_onewire", "inisetup", "uerrno",
        "_thread", "machine", "uhashlib", "uselect",
        "_webrepl", "math", "uhashlib", "usocket",
        "apa106", "micropython", "uheapq", "ussl",
        "btree", "uio", "ustruct",
        "builtins", "network", "ujson", "utime",
        "cmath", "ntptime", "umqtt/robust", "utimeq",
        "dht", "onewire", "umqtt/simple", "uwebsocket",
        "ds18x20", "sys", "uos", "uzlib",
        "esp", "uarray", "upip", "webrepl",
        "esp32", "ubinascii", "upip_utarfile", "webrepl_setup",
        "flashbdev", "ucollections", "upysh", "websocket_helper",
        "time",
    ];

    let findIncludeModuleNameInCode = (code) => {
        const regex = /^\s*?(?:import|from)\s+([^\s]+)/mg;

        let moduleList = [];
        let m;

        while ((m = regex.exec(code)) !== null) {
            if (m.index === regex.lastIndex) {
                regex.lastIndex++;
            }

            let moduleName = m[1];
            if (moduleList.indexOf(moduleName) < 0) {
                moduleList.push(moduleName);
            }
        }

        moduleList = moduleList.filter((moduleName) => moduleBuiltIn.indexOf(moduleName) < 0);

        return moduleList;
    }

    $("#connect-device").click(async () => {
        if (!serialPort) {
            if (await serialConnect()) {
                // The C5 uploader owns the interrupt sequence. A second Ctrl-C
                // loop here would interrupt a simultaneous raw REPL transfer.
                if (isEsp32C5Board()) return;
                let okFlag;
                okFlag = false;
                for (let i = 0; i < 100; i++) {
                    await writeSerialByte(3); // Ctrl + C
                    await sleep(50);
                    if (microPythonIsReadyNextCommand()) {
                        okFlag = true;
                        break;
                    }
                }

                if (!okFlag) {
                    NotifyE("Access to MicroPython error");
                    return;
                }
            }
        } else {

        }
    });

    $("#disconnect-device").click(async () => {
        if (serialPort) {
            autoConnectFlag = false;
            if (!isElectron) {

            } else {
                serialPort.close();
            }
        }
    });
