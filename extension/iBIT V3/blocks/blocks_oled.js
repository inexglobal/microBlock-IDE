Blockly.defineBlocksWithJsonArray([
    // Keep old projects with an explicit display size loadable.
    {
        "type": "ibit_oled_init",
        "message0": "OLED initialize %1",
        "args0": [
            {
                "type": "field_dropdown",
                "name": "size",
                "options": [["128x64", "0"], ["128x32", "1"]]
            }
        ],
        "previousStatement": null,
        "nextStatement": null,
        "colour": "#2980B9",
        "tooltip": "iBIT V3 › OLED\nSet the OLED size and reset the buffer. New projects automatically use 128x64."
    },
    {
        "type": "ibit_oled_draw_text",
        "message0": "OLED draw text %1 at x %2 y %3",
        "args0": [
            { "type": "input_value", "name": "text" },
            { "type": "input_value", "name": "x", "check": "Number" },
            { "type": "input_value", "name": "y", "check": "Number" }
        ],
        "inputsInline": true,
        "previousStatement": null,
        "nextStatement": null,
        "colour": "#2980B9",
        "tooltip": "iBIT V3 › OLED\nDraw text or a sensor reading in the buffer. Use OLED show to display it."
    },
    {
        "type": "ibit_oled_draw_line",
        "message0": "OLED draw line from x %1 y %2 to x %3 y %4",
        "args0": [
            { "type": "input_value", "name": "x1", "check": "Number" },
            { "type": "input_value", "name": "y1", "check": "Number" },
            { "type": "input_value", "name": "x2", "check": "Number" },
            { "type": "input_value", "name": "y2", "check": "Number" }
        ],
        "inputsInline": true,
        "previousStatement": null,
        "nextStatement": null,
        "colour": "#2980B9",
        "tooltip": "iBIT V3 › OLED\nDraw a line in the buffer. Use OLED show to display it."
    },
    {
        "type": "ibit_oled_draw_rect",
        "message0": "OLED draw rectangle at x %1 y %2 width %3 height %4 fill %5",
        "args0": [
            { "type": "input_value", "name": "x", "check": "Number" },
            { "type": "input_value", "name": "y", "check": "Number" },
            { "type": "input_value", "name": "width", "check": "Number" },
            { "type": "input_value", "name": "height", "check": "Number" },
            {
                "type": "field_dropdown",
                "name": "fill",
                "options": [["No", "0"], ["Yes", "1"]]
            }
        ],
        "inputsInline": true,
        "previousStatement": null,
        "nextStatement": null,
        "colour": "#2980B9",
        "tooltip": "iBIT V3 › OLED\nDraw a rectangle in the buffer, with or without a fill. Use OLED show to display it."
    },
    {
        "type": "ibit_oled_fill",
        "message0": "OLED fill",
        "previousStatement": null,
        "nextStatement": null,
        "colour": "#2980B9",
        "tooltip": "iBIT V3 › OLED\nFill the buffer with lit pixels. Use OLED show to update the screen."
    },
    {
        "type": "ibit_oled_clear",
        "message0": "OLED clear",
        "previousStatement": null,
        "nextStatement": null,
        "colour": "#2980B9",
        "tooltip": "iBIT V3 › OLED\nClear the buffer. Use OLED show to update the screen."
    },
    {
        "type": "ibit_oled_show",
        "message0": "OLED show",
        "previousStatement": null,
        "nextStatement": null,
        "colour": "#2980B9",
        "tooltip": "iBIT V3 › OLED\nSend the entire buffer to the OLED screen."
    },
    {
        "type": "ibit_oled_draw_bitmap",
        "message0": "OLED draw bitmap %1 at x %2 y %3",
        "args0": [
            {
                "type": "field_bitmap",
                "name": "image"
            },
            {
                "type": "input_value",
                "name": "x",
                "check": "Number"
            },
            {
                "type": "input_value",
                "name": "y",
                "check": "Number"
            }
        ],
        "inputsInline": true,
        "previousStatement": null,
        "nextStatement": null,
        "colour": "#2980B9",
        "tooltip": "iBIT V3 › OLED\nDraw a bitmap in the buffer. Use OLED show to display it."
    },
]);
