(() => {
    const number = name => ({
        type: "input_value",
        name,
        check: "Number"
    });

    const picker = () => ({
        type: "field_colour",
        name: "color",
        colour: "#ff0000"
    });

    const channels = () =>
        ["red", "green", "blue"].map(number);

    const defaults = {
        red: 255,
        green: 0,
        blue: 0,
        wait: 30,
        brightness: 50
    };

    function define(command, message, args, tooltip) {
        const type = "rgb_" + command;

        Blockly.defineBlocksWithJsonArray([{
            type,
            message0: "RGB (IO27) " + message,
            args0: args,
            inputsInline: true,
            previousStatement: null,
            nextStatement: null,
            colour: "#2C3E50",
            tooltip
        }]);

        const values = args
            .filter(arg => arg.type === "input_value")
            .map(({ name }) =>
                `<value name="${name}">
                    <shadow type="math_number">
                        <field name="NUM">${defaults[name]}</field>
                    </shadow>
                </value>`
            );

        Blockly.Blocks[type].xml =
            `<block type="${type}">${values.join("")}</block>`;
    }

    define(
        "setup",
        "setup",
        [],
        "Initialize one RGB LED on GPIO27. Brightness starts at 50%."
    );

    define(
        "set_color1",
        "set color %1",
        [picker()],
        "Choose the RGB LED color. Use show to apply it."
    );

    define(
        "set_color2",
        "set color Red %1 Green %2 Blue %3",
        channels(),
        "Set red, green and blue values from 0 to 255. Use show to apply the color."
    );

    define(
        "show",
        "show",
        [],
        "Apply the selected color to the RGB LED."
    );

    define(
        "clear",
        "clear",
        [],
        "Clear the RGB LED color. Use show to turn it off."
    );

    define(
        "rainbow",
        "rainbow with wait %1 ms",
        [number("wait")],
        "Cycle the RGB LED through rainbow colors."
    );

    define(
        "set_brightness",
        "set brightness %1 %%",
        [number("brightness")],
        "Set the brightness of subsequent colors from 0% to 100%."
    );
})();