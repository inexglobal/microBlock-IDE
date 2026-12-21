({
    name: "iBIT V3", // Name
    description: "Control iBIT V3 motors, servos, GPIO, analog inputs and an SSD1306 OLED with Mbits or OpenBIT.",
    author: "INEX",
    category: "Device Control",
    version: "1.0.0",
    icon: "/static/icon.png", // Category icon
    color: "#3498DB", // Category color (recommend some blocks color)
    blocks: [ // Blocks in Category
        {
            xml: `
                <block type="ibit_motor1">
                    <value name="speed">
                        <shadow type="math_number">
                            <field name="NUM">50</field>
                        </shadow>
                    </value>
                </block>
            `
        },
        {
            xml: `
                <block type="ibit_motor2">
                    <value name="speed1">
                        <shadow type="math_number">
                            <field name="NUM">50</field>
                        </shadow>
                    </value>
                    <value name="speed2">
                        <shadow type="math_number">
                            <field name="NUM">50</field>
                        </shadow>
                    </value>
                </block>
            `
        },
        {
            xml: `
                <block type="ibit_turn">
                    <value name="speed">
                        <shadow type="math_number">
                            <field name="NUM">50</field>
                        </shadow>
                    </value>
                </block>
            `
        },
        {
            xml: `
                <block type="ibit_spin">
                    <value name="speed">
                        <shadow type="math_number">
                            <field name="NUM">50</field>
                        </shadow>
                    </value>
                </block>
            `
        },
        "ibit_motor_stop",
        {
            xml: `
                <block type="ibit_servo">
                    <value name="angle">
                        <shadow type="math_number">
                            <field name="NUM">90</field>
                        </shadow>
                    </value>
                </block>
            `
        },
        "ibit_servo_stop",
        { xml: '<label text="GPIO"></label>' },
        "ibit_knob_read",
        {
            xml: `
                <block type="ibit_knob_max">
                    <value name="x">
                        <shadow type="ibit_knob_limit"><field name="NUM">100</field></shadow>
                    </value>
                </block>
            `
        },
        {
            xml: `
                <block type="ibit_knob_range">
                    <value name="x">
                        <shadow type="ibit_knob_limit"><field name="NUM">0</field></shadow>
                    </value>
                    <value name="y">
                        <shadow type="ibit_knob_limit"><field name="NUM">180</field></shadow>
                    </value>
                </block>
            `
        },
        "ibit_gpio_analog_read",
        "ibit_gpio_digital_read",
        {
            xml: `
                <block type="ibit_gpio_analog_write">
                    <value name="value">
                        <shadow type="math_number">
                            <field name="NUM">1023</field>
                        </shadow>
                    </value>
                </block>
            `
        },
        {
            xml: `
                <block type="ibit_gpio_digital_write">
                    <value name="value">
                        <shadow type="math_number">
                            <field name="NUM">1</field>
                        </shadow>
                    </value>
                </block>
            `
        },
        { xml: '<label text="External ADC"></label>' },
        "ibit_analog_read",
        { xml: '<label text="OLED"></label>' },
        "ibit_oled_init",
        {
            xml: `
                <block type="ibit_oled_draw_text">
                    <value name="text">
                        <shadow type="text">
                            <field name="TEXT">Hello!</field>
                        </shadow>
                    </value>
                    <value name="x">
                        <shadow type="math_number">
                            <field name="NUM">0</field>
                        </shadow>
                    </value>
                    <value name="y">
                        <shadow type="math_number">
                            <field name="NUM">0</field>
                        </shadow>
                    </value>
                </block>
            `
        },
        {
            xml: `
                <block type="ibit_oled_draw_line">
                    <value name="x1">
                        <shadow type="math_number">
                            <field name="NUM">0</field>
                        </shadow>
                    </value>
                    <value name="y1">
                        <shadow type="math_number">
                            <field name="NUM">0</field>
                        </shadow>
                    </value>
                    <value name="x2">
                        <shadow type="math_number">
                            <field name="NUM">60</field>
                        </shadow>
                    </value>
                    <value name="y2">
                        <shadow type="math_number">
                            <field name="NUM">60</field>
                        </shadow>
                    </value>
                </block>
            `
        },
        {
            xml: `
                <block type="ibit_oled_draw_rect">
                    <value name="x">
                        <shadow type="math_number">
                            <field name="NUM">0</field>
                        </shadow>
                    </value>
                    <value name="y">
                        <shadow type="math_number">
                            <field name="NUM">0</field>
                        </shadow>
                    </value>
                    <value name="width">
                        <shadow type="math_number">
                            <field name="NUM">60</field>
                        </shadow>
                    </value>
                    <value name="height">
                        <shadow type="math_number">
                            <field name="NUM">60</field>
                        </shadow>
                    </value>
                </block>
            `
        },
        "ibit_oled_fill",
        "ibit_oled_clear"
    ],
    chip: [
        "ESP32" // Chip support
    ]
});
