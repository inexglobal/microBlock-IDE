// Offline ESM bundle from esptool-js@0.7.1. The legacy ESP32 tools lack C5 support.
import { ESPLoader, Transport } from "./esptool-js/bundle.js";

export async function flashEsp32C5(port, firmware, url, setProgress) {
    setProgress(0, "Checking ESP32-C5 firmware...");
    const response = await fetch(url);
    if (!response.ok) throw new Error("Cannot load " + firmware.path);
    const data = new Uint8Array(await response.arrayBuffer());
    // Check the ESP image magic and chip ID, then verify the complete board image
    // before entering download mode or erasing any flash.
    if (data[0] !== 0xe9 || data[12] !== 23 || data[13] !== 0) {
        throw new Error("Expected an ESP32-C5 firmware image");
    }
    const digest = await crypto.subtle.digest("SHA-256", data);
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    if (hash !== firmware.sha256) throw new Error("Firmware checksum mismatch for " + firmware.path);

    const transport = new Transport(port);
    const loader = new ESPLoader({ transport, baudrate: 115200 });
    try {
        setProgress(0, "Connecting to ESP32-C5...");
        await loader.main();
        if (loader.chip.CHIP_NAME !== "ESP32-C5") {
            throw new Error("Expected ESP32-C5, detected " + loader.chip.CHIP_NAME);
        }

        setProgress(0, "Erasing flash...");
        await loader.writeFlash({
            // MicroPython's merged C5 binary begins at the bootloader, not at zero.
            fileArray: [{ address: 0x2000, data }],
            flashMode: "keep",
            flashFreq: "keep",
            flashSize: "keep",
            compress: true,
            eraseAll: true,
            reportProgress: (_, written, total) => setProgress(100 * written / total)
        });
        // esptool-js 0.7.1 only releases RTS in HardReset. Pulse EN with BOOT
        // released so the IPST-WiFi 5 starts MicroPython after writing.
        await port.setSignals({ dataTerminalReady: false, requestToSend: true });
        await new Promise(resolve => setTimeout(resolve, 100));
        await port.setSignals({ dataTerminalReady: false, requestToSend: false });
    } finally {
        if (port.readable || port.writable) await transport.disconnect();
    }
}
