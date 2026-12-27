var firmwareUpdateMode = false;
let skipFirmwareUpgrade = false;

(() => {
    console.log("[firmware.js] loaded");

    let uf2MountPath = "";
    let windowFirmwareUpdate = null;
    let rp2DriveCheckTimer = null;
    let rp2DrivePollingActive = false;
    let rp2DrivePollingToken = 0;
    const DEBUG_RP2 = false;

    const setFirmwareProgress = (percent, text = "") => {
        const p = Math.max(0, Math.min(100, Number(percent) || 0));
        $("#firmware-upgrade-dialog .progress-box > .back-drop").width(`${p}%`);
        $("#firmware-upgrade-dialog .progress-box > .caption").text(
            text || `${p.toFixed(2)}%`
        );
    };

    const resetFirmwareProgress = () => {
        setFirmwareProgress(0, "");
    };

    const showFirmwareDone = (success, message) => {
        $("#firmware-upgrade-dialog article.done .icon").hide();

        if (success) {
            $("#firmware-upgrade-dialog article.done .icon.success").show();
            $("#firmware-upgrade-dialog .upload-btn").show();
        } else {
            $("#firmware-upgrade-dialog article.done .icon.fail").show();
            $("#firmware-upgrade-dialog .upload-btn").hide();
        }

        $("#firmware-upgrade-status").text(message);
        $("#firmware-upgrade-dialog article.doing").hide();
        $("#firmware-upgrade-dialog article.done").show();
        $("#firmware-upgrade-dialog .close-btn").show();
    };

    const firmwareDownloadFile = (uri, name) => {
        const link = document.createElement("a");
        link.setAttribute("download", name);
        link.href = uri;
        document.body.appendChild(link);
        link.click();
        link.remove();
    };

    const fileExists = (targetPath) => {
        try {
            return nodeFS.existsSync(targetPath);
        } catch (e) {
            return false;
        }
    };

    const closeSerialPort = (port) => new Promise((resolve, reject) => {
        if (!port || !port.isOpen) {
            resolve();
            return;
        }

        port.close((error) => error ? reject(error) : resolve());
    });

    const prepareBundledExecutable = (bundledPath) => {
        const platform = os.platform();
        if (platform !== "linux" && platform !== "darwin") {
            return bundledPath;
        }

        try {
            nodeFS.accessSync(bundledPath, nodeFS.constants.X_OK);
            return bundledPath;
        } catch (error) {
            try {
                nodeFS.chmodSync(bundledPath, 0o755);
                nodeFS.accessSync(bundledPath, nodeFS.constants.X_OK);
                return bundledPath;
            } catch (chmodError) {
                // AppImage contents are mounted read-only. Copy the tool to a
                // writable location if the package lost its executable bit.
                const appVersion = pjson?.version || "current";
                const runtimeDir = path.join(
                    remote.app.getPath("userData"),
                    "firmware-tools",
                    appVersion
                );
                const runtimePath = path.join(runtimeDir, path.basename(bundledPath));

                nodeFS.mkdirSync(runtimeDir, { recursive: true });
                nodeFS.copyFileSync(bundledPath, runtimePath);
                nodeFS.chmodSync(runtimePath, 0o700);
                nodeFS.accessSync(runtimePath, nodeFS.constants.X_OK);

                return runtimePath;
            }
        }
    };

    const findRP2DriveWindows = async () => {
        try {
            const drives = await new Promise((resolve) => {
                let stdout = "";
                let stderr = "";

                const psCommand =
                    'Get-CimInstance Win32_LogicalDisk | Select-Object DeviceID,VolumeName | ConvertTo-Csv -NoTypeInformation';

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
                    if (stderr.trim() && DEBUG_RP2) {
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

                            if (deviceID) {
                                info.push({
                                    mounted: deviceID + "\\",
                                    volumeName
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

            if (DEBUG_RP2) console.log("Drive", drives);

            for (const drive of drives) {
                const mount = drive.mounted;
                if (!mount) continue;

                const label = (drive.volumeName || "").toUpperCase();
                if (label === "RPI-RP2" || label === "BOOTSEL") {
                    if (DEBUG_RP2) console.log("RP2 Drive info", drive);
                    return mount;
                }

                const infoFile = path.join(mount, "INFO_UF2.TXT");
                if (fileExists(infoFile)) {
                    if (DEBUG_RP2) console.log("RP2 Drive info", drive);
                    return mount;
                }
            }
        } catch (err) {
            console.error("findRP2DriveWindows error:", err);
        }

        return "";
    };

    const findRP2DriveUnix = async () => {
        try {
            const drives = await new Promise((resolve) => {
                let stdout = "";
                let settled = false;

                const finish = (drivesFound) => {
                    if (settled) return;
                    settled = true;
                    resolve(drivesFound);
                };

                const df_h = spawn("df", ["-Pk"], { shell: false });

                df_h.stdout.on("data", (data) => {
                    stdout += data.toString();
                });

                df_h.stderr.on("data", (data) => {
                    if (DEBUG_RP2) console.log("df stderr:", data.toString());
                });

                df_h.on("error", (error) => {
                    console.error("df spawn error:", error);
                    finish([]);
                });

                df_h.on("close", () => {
                    try {
                        const info = stdout
                            .split(/\r?\n/)
                            .map((line) => line.match(/^(\/dev\/\S+)\s+(\d+)\s+\d+\s+\d+\s+\d+%\s+(.+)$/))
                            .filter(Boolean)
                            .map((match) => ({
                                filesystem: match[1],
                                blocks: +match[2] * 1024,
                                mounted: match[3].replace(/\\([0-7]{3})/g, (value, octal) =>
                                    String.fromCharCode(parseInt(octal, 8))
                                )
                            }));
                        finish(info);
                    } catch (e) {
                        console.error("parse df error:", e);
                        finish([]);
                    }
                });
            });

            if (DEBUG_RP2) console.log("Drive", drives);

            for (const drive of drives) {
                const mount = drive.mounted;
                if (!mount) continue;

                const infoFile = path.join(mount, "INFO_UF2.TXT");
                if (fileExists(infoFile)) {
                    if (DEBUG_RP2) console.log("RP2 Drive info", drive);
                    return mount;
                }
            }
        } catch (err) {
            console.error("findRP2DriveUnix error:", err);
        }

        return "";
    };

    const findRP2Drive = async () => {
        if (!isElectron) return "";

        const platform = os.platform();

        if (platform === "win32") {
            return await findRP2DriveWindows();
        }

        if (platform === "linux" || platform === "darwin") {
            return await findRP2DriveUnix();
        }

        return "";
    };

    const stopRP2DrivePolling = () => {
        rp2DrivePollingActive = false;
        rp2DrivePollingToken += 1;

        if (rp2DriveCheckTimer) {
            clearTimeout(rp2DriveCheckTimer);
            rp2DriveCheckTimer = null;
        }
    };

    const startRP2DrivePolling = () => {
        stopRP2DrivePolling();

        rp2DrivePollingActive = true;
        const myToken = ++rp2DrivePollingToken;

        const checkRP2DriveAvailable = async () => {
            if (!rp2DrivePollingActive || myToken !== rp2DrivePollingToken) return;

            try {
                const mount = await findRP2Drive();

                if (!rp2DrivePollingActive || myToken !== rp2DrivePollingToken) return;

                if (mount) {
                    uf2MountPath = mount;
                    $("#firmware-upgrade-dialog .note-for-rp2").hide();
                    $("#install-firmware-button").prop("disabled", false);
                    stopRP2DrivePolling();
                    return;
                }
            } catch (e) {
                if (rp2DrivePollingActive && myToken === rp2DrivePollingToken) {
                    console.error("checkRP2DriveAvailable error:", e);
                }
            }

            if (!rp2DrivePollingActive || myToken !== rp2DrivePollingToken) return;

            rp2DriveCheckTimer = setTimeout(checkRP2DriveAvailable, 1000);
        };

        checkRP2DriveAvailable();
    };

    const copyUF2WithProgress = (sourceFile, destFile) => {
        return new Promise((resolve, reject) => {
            nodeFS.stat(sourceFile, (err, stat) => {
                if (err) {
                    reject(err);
                    return;
                }

                const fileSize = stat.size;
                let bytesCopied = 0;
                let finished = false;

                const readStream = nodeFS.createReadStream(sourceFile);
                const writeStream = nodeFS.createWriteStream(destFile);

                const fail = (error) => {
                    if (finished) return;
                    finished = true;
                    try { readStream.destroy(); } catch (e) {}
                    try { writeStream.destroy(); } catch (e) {}
                    reject(error);
                };

                readStream.on("data", (chunk) => {
                    bytesCopied += chunk.length;
                    const percent = (bytesCopied / fileSize) * 100;
                    setFirmwareProgress(
                        percent,
                        `${percent.toFixed(2)}% (${bytesCopied} / ${fileSize} bytes)`
                    );
                });

                readStream.on("error", fail);
                writeStream.on("error", fail);

                writeStream.on("close", () => {
                    if (finished) return;
                    finished = true;
                    setFirmwareProgress(
                        100,
                        `100.00% (${fileSize} / ${fileSize} bytes)`
                    );
                    resolve();
                });

                readStream.pipe(writeStream);
            });
        });
    };

    async function firmwareUpgradeFlow({ microPythonMissing = false, fromUpload = false } = {}) {
        console.log("[firmware.js] firmwareUpgradeFlow called");

        let board = boards.find(board => board.id === boardId);
        if (!board) {
            console.error("[firmware.js] board not found:", boardId);
            return;
        }

        setFirmwareOptions(board.firmware);

        stopRP2DrivePolling();

        // Web users still need the BOOT instructions after downloading the UF2.
        const isRP2 = (board.chip || "").startsWith("RP2");
        $("#firmware-upgrade-dialog .note-for-rp2").toggle(isRP2);

        // Reuse the IDE's serial port when an upload triggered this prompt.
        const useC5Loader = board.firmware.some(firmware => firmware.cpu === "ESP32-C5");
        let prompt = board.firmware.length === 1
            ? "MicroPython firmware for your board"
            : "Choose the MicroPython firmware for your board.";
        if (microPythonMissing) prompt = "MicroPython was not detected. Check the board and USB connection before upgrading.";
        else if (fromUpload) prompt = "Your MicroPython firmware is out of date.";
        $("#firmware-prompt").text(prompt);
        $("#continue-upload").toggle(!microPythonMissing);
        $("#firmware-upgrade-dialog .firmware-erase-warning").toggle(board.chip === "ESP32");
        if (!isElectron && board.chip === "ESP32" && !useC5Loader && !fromUpload) {
            const w = 600, h = 460;
            const y = (window.top.outerHeight / 2) + window.top.screenY - (h / 2);
            const x = (window.top.outerWidth / 2) + window.top.screenX - (w / 2);
            windowFirmwareUpdate = window.open(
                "/firmware.html?board=" + encodeURI(boardId) + "&firmware=" + encodeURI(JSON.stringify(board.firmware)),
                "Firmware Update",
                `width=600,height=500,top=${y},left=${x}`
            );
            return;
        }

        const waitForDrive = isElectron && isRP2;
        $("#install-firmware-button").prop("disabled", waitForDrive);
        if (waitForDrive) startRP2DrivePolling();

        $("#firmware-upgrade-dialog article").hide();
        $("#firmware-upgrade-dialog article.todo").show();
        $("#firmware-upgrade-dialog").show();
    }

    window.firmwareUpgradeFlow = firmwareUpgradeFlow;
    globalThis.firmwareUpgradeFlow = firmwareUpgradeFlow;

    $("#install-firmware-button").off("click.firmware").on("click.firmware", async () => {
        $("#firmware-upgrade-dialog article.todo").hide();
        resetFirmwareProgress();
        $("#firmware-upgrade-dialog article.doing").show();
        $("#firmware-upgrade-dialog .close-btn").hide();

        let board = boards.find(board => board.id === boardId);
        if (!board) {
            showFirmwareDone(false, "Board not found");
            return;
        }

        const chipId = board?.chip || "ESP32";

        let fwIndex = +$("#firmware-version-select").val();
        const firmware = board.firmware[fwIndex];
        let fwPath = firmware.path;

        if (firmware.cpu === "ESP32-C5") {
            const previousAutoConnect = autoConnectFlag;
            autoConnectFlag = false;
            try {
                if (!serialPort && !await serialConnect()) {
                    showFirmwareDone(false, "Serial connection cancelled");
                    return;
                }
                const { flashEsp32C5 } = await import("../firmware-update/esp32-c5.js");
                const url = fwPath.startsWith("/") ? fwPath : `/boards/${board.id}/${fwPath}`;
                await flashEsp32C5(firmwareSerialPort(), firmware, url, setFirmwareProgress);
                showFirmwareDone(true, "Firmware Upgrade Successful");
            } catch (error) {
                showFirmwareDone(false, "Firmware Upgrade Fail : " + error.toString());
            } finally {
                autoConnectFlag = previousAutoConnect;
            }
            return;
        }

        if (!isElectron) {
            fwPath = fwPath.startsWith("/") ? fwPath : `/boards/${boardId}/${fwPath}`;
        } else {
            fwPath = fwPath.startsWith("/")
                ? sharedObj.rootPath + fwPath
                : `${sharedObj.rootPath}/boards/${boardId}/${fwPath}`;
            fwPath = path.normalize(fwPath);
        }

        if (chipId === "ESP32") {
            if (!isElectron) {
                try {
                    let data = await (await fetch(fwPath)).arrayBuffer();
                    console.log(typeof data, data);

                    if (!serialPort) {
                        if (!await serialConnect()) {
                            showFirmwareDone(false, "Serial connect cancelled");
                            return;
                        }
                        await sleep(300);
                    }

                    const debugMsg = (...args) => {
                        function getStackTrace() {
                            let stack = new Error().stack;
                            stack = stack.split("\n").map(v => v.trim());
                            for (let i = 0; i < 3; i++) {
                                stack.shift();
                            }

                            let trace = [];
                            for (let line of stack) {
                                line = line.replace("at ", "");
                                trace.push({
                                    "func": line.substr(0, line.indexOf("(") - 1),
                                    "pos": line.substring(line.indexOf(".js:") + 4, line.lastIndexOf(":"))
                                });
                            }

                            return trace;
                        }

                        let stack = getStackTrace();
                        stack.shift();
                        let top = stack.shift();
                        let prefix = "[" + top.func + ":" + top.pos + "] ";

                        for (let arg of args) {
                            if (typeof arg == "string") {
                                console.log(prefix + arg);
                            } else if (typeof arg == "number") {
                                console.log(prefix + arg);
                            } else if (typeof arg == "boolean") {
                                console.log(prefix + (arg ? "true" : "false"));
                            } else if (Array.isArray(arg)) {
                                console.log(prefix + "[" + arg.map(value => espTool.toHex(value)).join(", ") + "]");
                            } else if (typeof arg == "object" && (arg instanceof Uint8Array)) {
                                console.log(prefix + "[" + Array.from(arg).map(value => espTool.toHex(value)).join(", ") + "]");
                            } else {
                                console.log(prefix + "Unhandled type of argument:" + typeof arg);
                                console.log(arg);
                            }
                            prefix = "";
                        }
                    };

                    firmwareUpdateMode = true;

                    const logMsg = (a) => {
                        console.log(a);
                        $("#firmware-upgrade-dialog .progress-box > .caption").text(a);
                    };

                    const espTool = new EspLoader({
                        updateProgress: (part, percentage, address) => {
                            setFirmwareProgress(percentage, `Write at ${address} (${percentage}%)`);
                        },
                        logMsg,
                        debugMsg,
                        debug: false
                    });

                    let synced = false;
                    for (let i = 0; i < 20; i++) {
                        logMsg("Enter to Bootloader...");
                        if (!await espTool.connect()) {
                            continue;
                        }

                        await sleep(500);

                        try {
                            logMsg("Sync...");
                            await espTool.sync();
                        } catch (e) {
                            continue;
                        }

                        synced = true;
                        break;
                    }

                    if (!synced) {
                        throw new Error("Connect fail");
                    }

                    console.log("Connected to", await espTool.chipName());
                    console.log("MAC Address:", espTool.macAddr());

                    const espToolStub = await espTool.runStub();

                    logMsg("Erase Flash...");
                    await espToolStub.eraseFlash();

                    const file = board.firmware[fwIndex].path;
                    await espToolStub.flashData(data, 0x1000, file);

                    await espTool.disconnect();

                    espTool.setPortBaudRate(115200);

                    showFirmwareDone(true, "Firmware Upgrade Successful");
                } catch (err) {
                    console.error(err);
                    showFirmwareDone(false, "Firmware Upgrade Fail : " + err.toString());
                } finally {
                    firmwareUpdateMode = false;
                }
            } else {
                let comPort;
                const beforeAutoConnectFlag = autoConnectFlag;
                autoConnectFlag = false;

                if (serialPort) {
                    const connectedPort = serialPort;
                    comPort = connectedPort.path;
                    try {
                        await closeSerialPort(connectedPort);
                    } catch (error) {
                        autoConnectFlag = beforeAutoConnectFlag;
                        showFirmwareDone(false, "Unable to close serial port: " + error.toString());
                        return;
                    }
                } else {
                    try {
                        comPort = await showPortSelect();
                    } catch (e) {
                        autoConnectFlag = beforeAutoConnectFlag;
                        showFirmwareDone(false, "Port selection cancelled");
                        return;
                    }
                }

                let esptoolName = {
                    darwin: "esptool",
                    linux: "esptool-ubuntu-x64",
                    win32: "esptool.exe"
                };

                const platform = os.platform();
                if (!esptoolName[platform]) {
                    autoConnectFlag = beforeAutoConnectFlag;
                    showFirmwareDone(false, "Firmware upgrade is not supported on " + platform);
                    return;
                }

                if (platform === "linux" && os.arch() !== "x64") {
                    autoConnectFlag = beforeAutoConnectFlag;
                    showFirmwareDone(false, "The bundled Linux esptool requires an x64 system");
                    return;
                }

                const bundledEsptoolPath = path.normalize(
                    sharedObj.rootPath + "/../bin/esptool/" + esptoolName[platform]
                );
                let esptoolPath;

                try {
                    esptoolPath = prepareBundledExecutable(bundledEsptoolPath);
                } catch (error) {
                    autoConnectFlag = beforeAutoConnectFlag;
                    showFirmwareDone(false, "Unable to prepare esptool: " + error.toString());
                    return;
                }

                let arg = [
                    "--chip", "esp32",
                    "--port", comPort,
                    "--baud", "115200",
                    "write_flash",
                    "--compress",
                    "--erase-all",
                    "--flash_mode", "dio",
                    "--flash_freq", "40m",
                    "--flash_size", "detect",
                    "0x1000", fwPath
                ];

                let esptool = spawn(esptoolPath, arg, { shell: false });
                let esptoolStderr = "";
                let esptoolFinished = false;

                const finishEsptool = async (success, message) => {
                    if (esptoolFinished) return;
                    esptoolFinished = true;
                    autoConnectFlag = beforeAutoConnectFlag;
                    showFirmwareDone(success, message);

                    if (success) {
                        await serialConnectElectron(comPort);
                    } else {
                        autoConnectCheck();
                    }
                };

                let pendingLine = "";
                esptool.stdout.on("data", (data) => {
                    console.log("stdout:", data.toString());

                    // esptool uses carriage returns and flushes without a newline.
                    // A stdout chunk can contain several updates or just part of one.
                    const lines = (pendingLine + data.toString()).split(/[\r\n]/);
                    pendingLine = lines.pop();
                    if (/%\)\s*$/.test(pendingLine)) {
                        lines.push(pendingLine);
                        pendingLine = "";
                    }
                    for (const line of lines) {
                        const write = /Writing at 0x([\da-f]+)\.*\s*\(\s*(\d+)\s*%\)/i.exec(line);
                        if (write) {
                            const hex = write[1].toUpperCase().padStart(8, "0");
                            setFirmwareProgress(+write[2], `Write at 0x${hex} (${write[2]}%)`);
                        } else if (line.trim()) {
                            $("#firmware-upgrade-dialog .progress-box > .caption").text(line.trim());
                        }
                    }
                });

                esptool.stderr.on("data", (data) => {
                    const text = data.toString();
                    esptoolStderr += text;
                    console.log("stderr:", text);
                });

                esptool.on("error", (error) => {
                    console.error("esptool spawn error:", error);
                    finishEsptool(false, "Unable to start esptool: " + error.toString());
                });

                esptool.on("close", (code) => {
                    console.warn("esptool exit code", code);

                    if (code === 0) {
                        finishEsptool(true, "Firmware Upgrade Successful");
                    } else {
                        const detail = esptoolStderr.trim().split(/\r?\n/).filter(Boolean).pop();
                        finishEsptool(
                            false,
                            "Firmware Upgrade Fail with code " + code + (detail ? ": " + detail : "")
                        );
                    }
                });
            }
        } else if (chipId.indexOf("RP2") >= 0) {
            try {
                stopRP2DrivePolling();

                if (!isElectron) {
                    firmwareDownloadFile(fwPath, "firmware.uf2");
                    setFirmwareProgress(100, "Downloaded firmware.uf2");
                    showFirmwareDone(
                        true,
                        "Downloaded UF2 file. Please copy it to the RP2 drive manually."
                    );
                } else {
                    if (!uf2MountPath) {
                        uf2MountPath = await findRP2Drive();
                    }

                    if (!uf2MountPath) {
                        throw new Error("RP2 drive not found. Hold BOOT and press RESET first.");
                    }

                    const infoFile = path.join(uf2MountPath, "INFO_UF2.TXT");
                    if (!fileExists(infoFile)) {
                        throw new Error("INFO_UF2.TXT not found on RP2 drive.");
                    }

                    const sourceFile = fwPath;
                    const destFile = path.join(uf2MountPath, "firmware.uf2");

                    setFirmwareProgress(0, "Preparing copy...");
                    await copyUF2WithProgress(sourceFile, destFile);

                    showFirmwareDone(true, "Firmware Upgrade Successful");
                }
            } catch (err) {
                console.error(err);
                showFirmwareDone(false, "Firmware Upgrade Fail : " + err.toString());
            }
        } else {
            showFirmwareDone(false, "Unsupported chip: " + chipId);
        }
    });

    $("#firmware-upgrade-dialog .upload-btn").off("click.firmware").on("click.firmware", () => {
        $("#upload-program").click();
        $("#firmware-upgrade-dialog .close-btn").click();
    });

    $("#firmware-upgrade-dialog .close-btn").off("click.firmware").on("click.firmware", () => {
        stopRP2DrivePolling();
        $("#firmware-upgrade-dialog").hide();
    });

    $("#continue-upload").off("click.firmware").on("click.firmware", () => {
        skipFirmwareUpgrade = true;
        $("#firmware-upgrade-dialog .close-btn").click();
        $("#upload-program").click();
    });
})();
