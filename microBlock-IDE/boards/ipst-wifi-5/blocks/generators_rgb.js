(() => {
    const python = Blockly.Python;
    const value = (block, name, fallback = "0") =>
        python.valueToCode(block, name, python.ORDER_NONE) || fallback;
    const strip = () => python.nameDB_.getName("rgb_strip", Blockly.Names.NameType.DEVELOPER_VARIABLE);

    python.forBlock.rgb_setup = () => {
        python.definitions_.from_machine_import_pin =
            "from machine import Pin";

        python.definitions_.from_sled_import_neopixel =
            "from neopixel import NeoPixel";

        return `${strip()} = NeoPixel(Pin(27, Pin.OUT), 1)\n` +
            `${strip()}.bright = 50\n`;
    };

    function colorFunction() {
        return python.provideFunction_("rgb_color", [
            "def " + python.FUNCTION_NAME_PLACEHOLDER_ + "(strip, red, green, blue):",
            "  return tuple(max(0, min(255, int(c))) * strip.bright // 100 for c in (red, green, blue))"
        ]);
    }

    function setColor(block, usePicker) {
        const channels = usePicker
            ? block.getFieldValue("color")
                .slice(1).match(/../g)
                .map(hex => parseInt(hex, 16))
            : ["red", "green", "blue"]
                .map(name => value(block, name));

        const color =
            `${colorFunction()}(${strip()}, ${channels.join(", ")})`;

        return `${strip()}[0] = ${color}\n`;
    }

    python.forBlock.rgb_set_color1 = block =>
        setColor(block, true);

    python.forBlock.rgb_set_color2 = block =>
        setColor(block, false);

    python.forBlock.rgb_fill_color1 = block =>
        setColor(block, true);

    python.forBlock.rgb_fill_color2 = block =>
        setColor(block, false);
    python.forBlock.rgb_show = () => `${strip()}.write()\n`;
    python.forBlock.rgb_clear = () => `${strip()}.fill((0, 0, 0))\n`;
    python.forBlock.rgb_set_brightness = block =>
        `${strip()}.bright = max(0, min(100, int(${value(block, "brightness", "50")})))\n`;

    python.forBlock.rgb_rainbow = block => {
        python.definitions_.from_time_import_sleep_ms = "from time import sleep_ms";
        const color = colorFunction();
        const rainbow = python.provideFunction_("rgb_rainbow", [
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
