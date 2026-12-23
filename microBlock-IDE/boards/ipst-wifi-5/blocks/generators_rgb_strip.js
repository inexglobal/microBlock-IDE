(() => {
    const python = Blockly.Python;
    const value = (block, name, fallback = "0") =>
        python.valueToCode(block, name, python.ORDER_NONE) || fallback;
    const strip = () => python.nameDB_.getName("rgb_strip", Blockly.Names.NameType.DEVELOPER_VARIABLE);

    python.forBlock.rgb_strip_setup = block => {
        // Share imports with SLED, but keep the external strip and brightness independent.
        python.definitions_.from_machine_import_pin = "from machine import Pin";
        python.definitions_.from_sled_import_neopixel = "from neopixel import NeoPixel";
        const pin = value(block, "pin", "5");
        const count = value(block, "count", "8");
        return `${strip()} = NeoPixel(Pin(int(${pin}), Pin.OUT), max(1, int(${count})))\n` +
            `${strip()}.bright = 50\n`;
    };

    function colorFunction() {
        return python.provideFunction_("rgb_strip_color", [
            "def " + python.FUNCTION_NAME_PLACEHOLDER_ + "(strip, red, green, blue):",
            "  return tuple(max(0, min(255, int(c))) * strip.bright // 100 for c in (red, green, blue))"
        ]);
    }

    function setColor(block, fill, usePicker) {
        const channels = usePicker
            ? block.getFieldValue("color").slice(1).match(/../g).map(hex => parseInt(hex, 16))
            : ["red", "green", "blue"].map(name => value(block, name));
        const color = `${colorFunction()}(${strip()}, ${channels.join(", ")})`;
        if (fill) return `${strip()}.fill(${color})\n`;
        const set = python.provideFunction_("rgb_strip_set", [
            "def " + python.FUNCTION_NAME_PLACEHOLDER_ + "(strip, number, color):",
            "  index = int(number)",
            "  if 0 <= index < strip.n:",
            "    strip[index] = color"
        ]);
        return `${set}(${strip()}, ${value(block, "n")}, ${color})\n`;
    }

    python.forBlock.rgb_strip_set_color1 = block => setColor(block, false, true);
    python.forBlock.rgb_strip_set_color2 = block => setColor(block, false, false);
    python.forBlock.rgb_strip_fill_color1 = block => setColor(block, true, true);
    python.forBlock.rgb_strip_fill_color2 = block => setColor(block, true, false);
    python.forBlock.rgb_strip_show = () => `${strip()}.write()\n`;
    python.forBlock.rgb_strip_clear = () => `${strip()}.fill((0, 0, 0))\n`;
    python.forBlock.rgb_strip_set_brightness = block =>
        `${strip()}.bright = max(0, min(100, int(${value(block, "brightness", "50")})))\n`;

    python.forBlock.rgb_strip_rainbow = block => {
        python.definitions_.from_time_import_sleep_ms = "from time import sleep_ms";
        const color = colorFunction();
        const rainbow = python.provideFunction_("rgb_strip_rainbow", [
            "def " + python.FUNCTION_NAME_PLACEHOLDER_ + "(strip, wait):",
            "  for frame in range(256):",
            "    for i in range(strip.n):",
            "      pos = (256 * i // strip.n + frame) % 256",
            "      if pos < 85:",
            `        strip[i] = ${color}(strip, pos * 3, 255 - pos * 3, 0)`,
            "      elif pos < 170:",
            "        pos -= 85",
            `        strip[i] = ${color}(strip, 255 - pos * 3, 0, pos * 3)`,
            "      else:",
            "        pos -= 170",
            `        strip[i] = ${color}(strip, 0, pos * 3, 255 - pos * 3)`,
            "    strip.write()",
            "    sleep_ms(wait)"
        ]);
        return `${rainbow}(${strip()}, max(0, int(${value(block, "wait", "30")})))\n`;
    };
})();
