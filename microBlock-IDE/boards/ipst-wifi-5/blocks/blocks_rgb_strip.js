(() => {
    const number = name => ({ type: "input_value", name, check: "Number" });
    const picker = () => ({ type: "field_colour", name: "color", colour: "#ff0000" });
    const channels = () => ["red", "green", "blue"].map(number);
    const defaults = { pin: 5, count: 8, n: 0, red: 255, green: 0, blue: 0, wait: 30, brightness: 50 };

    function define(command, message, args, tooltip) {
        const type = "rgb_strip_" + command;
        Blockly.defineBlocksWithJsonArray([{
            type,
            message0: "RGB Strip " + message,
            args0: args,
            inputsInline: true,
            previousStatement: null,
            nextStatement: null,
            colour: "#2C3E50",
            tooltip
        }]);
        const values = args.filter(arg => arg.type === "input_value").map(({ name }) =>
            `<value name="${name}"><shadow type="math_number"><field name="NUM">${defaults[name]}</field></shadow></value>`
        );
        Blockly.Blocks[type].xml = `<block type="${type}">${values.join("")}</block>`;
    }

    define("setup", "setup GPIO %1 LEDs %2", [number("pin"), number("count")],
        "Set the data pin and number of LEDs on the external strip. Brightness starts at 50%.");
    define("set_color1", "number %1 set color %2", [number("n"), picker()],
        "Choose a color for one LED, starting at 0. Use RGB Strip show to apply it.");
    define("set_color2", "number %1 set color Red %2 Green %3 Blue %4", [number("n"), ...channels()],
        "Set red, green and blue (0–255) for one LED, starting at 0. Use RGB Strip show to apply it.");
    define("fill_color1", "fill color %1", [picker()],
        "Set all LEDs to one color. Use RGB Strip show to apply it.");
    define("fill_color2", "fill color Red %1 Green %2 Blue %3", channels(),
        "Mix red, green and blue (0–255) for all LEDs. Use RGB Strip show to apply it.");
    define("show", "show", [], "Send the prepared colors to the external strip.");
    define("clear", "clear", [], "Set all LEDs to black. Use RGB Strip show to turn them off.");
    define("rainbow", "rainbow with wait %1 ms", [number("wait")],
        "Show one rainbow cycle. Increase the delay between frames to slow it down.");
    define("set_brightness", "set brightness %1 %%", [number("brightness")],
        "Set the brightness of subsequent colors from 0% to 100%.");
})();
