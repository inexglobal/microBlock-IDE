({
    name: "iBIT V3", // Name
    description: "Control iBIT V3 motors, servos, GPIO, analog inputs and an SSD1306 OLED with Mbits or OpenBIT.",
    author: "INEX",
    category: "Device Control",
    version: "1.0.0",
    icon: "/static/icon.png", // Category icon
    color: "#3498DB", // Category color (recommend some blocks color)
    blocks: [ // Blocks in Category
        { xml: '<label text="OLED" web-class="ibit-v3-heading ibit-v3-oled"/><sep gap="10"/>' },
        {
            xml: `
                <block type="ibit_oled_draw_text" gap="12">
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
                <block type="ibit_oled_draw_bitmap" gap="12">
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
                <block type="ibit_oled_draw_line" gap="12">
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
                <block type="ibit_oled_draw_rect" gap="12">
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
        { xml: '<block type="ibit_oled_fill" gap="12"/>' },
        { xml: '<block type="ibit_oled_clear" gap="12"/>' },
        "ibit_oled_show",

        { xml: '<label text="GPIO" web-class="ibit-v3-heading ibit-v3-io"/><sep gap="10"/>' },
        { xml: '<block type="ibit_gpio_analog_read" gap="12"/>' },
        { xml: '<block type="ibit_gpio_digital_read" gap="12"/>' },
        {
            xml: `
                <block type="ibit_gpio_analog_write" gap="12">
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

        { xml: '<label text="KNOB" web-class="ibit-v3-heading ibit-v3-io"/><sep gap="10"/>' },
        { xml: '<block type="ibit_knob_read" gap="12"/>' },
        {
            xml: `
                <block type="ibit_knob_max" gap="12">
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

        { xml: '<label text="External ADC" web-class="ibit-v3-heading ibit-v3-adc"/><sep gap="10"/>' },
        "ibit_v3_analog_read",

        { xml: '<label text="DC Motor" web-class="ibit-v3-heading"/><sep gap="10"/>' },
        {
            xml: `
                <block type="ibit_v3_motor1" gap="12">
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
                <block type="ibit_v3_motor2" gap="12">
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
                <block type="ibit_v3_turn" gap="12">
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
                <block type="ibit_v3_spin" gap="12">
                    <value name="speed">
                        <shadow type="math_number">
                            <field name="NUM">50</field>
                        </shadow>
                    </value>
                </block>
            `
        },
        "ibit_v3_motor_stop",

        { xml: '<label text="Servo" web-class="ibit-v3-heading"/><sep gap="10"/>' },
        {
            xml: `
                <block type="ibit_v3_servo" gap="12">
                    <value name="angle">
                        <shadow type="math_number">
                            <field name="NUM">90</field>
                        </shadow>
                    </value>
                </block>
            `
        },
        "ibit_v3_servo_stop"
    ],
    chip: [
        "ESP32" // Chip support
    ]
});
