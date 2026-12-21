if (typeof document !== 'undefined' && !document.getElementById('ibit-v3-toolbox-styles')) {
    const style = document.createElement('style');
    style.id = 'ibit-v3-toolbox-styles';
    style.textContent = `
        .ibit-v3-heading .blocklyFlyoutLabelText {
            fill: #213547 !important;
            font-size: 17px !important;
            font-weight: 700 !important;
            transform: translateX(11px);
        }
        .ibit-v3-heading .blocklyFlyoutLabelBackground {
            opacity: 1;
            width: 4px;
            rx: 2px;
            fill: var(--ibit-v3-accent, #3498DB);
        }
        .ibit-v3-io { --ibit-v3-accent: #E53935; }
        .ibit-v3-adc { --ibit-v3-accent: #138578; }
        .ibit-v3-oled { --ibit-v3-accent: #2980B9; }
    `;
    document.head.appendChild(style);
}

Blockly.defineBlocksWithJsonArray(
[{
    "type": "ibit_v3_motor1",
    "message0": "setMotor %1 Direction %2 Speed %3",
    "args0": [
        {
            "type": "field_dropdown",
            "name": "n",
            "options": [
                [ "1", "M1" ],
                [ "2", "M2" ]
            ]
        },
        {
            "type": "field_dropdown",
            "name": "dir",
            "options": [
                [ "Forward", "FORWARD" ],
                [ "Backward", "BACKWARD" ]
            ]
        },
        {
            "type": "input_value",
            "name": "speed",
            "check": "Number"
        }
    ],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#3498DB",
    "tooltip": "iBIT V3 › DC Motor\nSet the direction and speed of motor 1 or 2.",
    "helpUrl": ""
},
{
    "type": "ibit_v3_motor2",
    "message0": "Motor2 %1 speed1 %2 speed2 %3",
    "args0": [
        {
            "type": "field_dropdown",
            "name": "dir",
            "options": [
                [ "Forward", "FORWARD" ],
                [ "Backward", "BACKWARD" ]
            ]
        },
        {
            "type": "input_value",
            "name": "speed1",
            "check": "Number"
        },
        {
            "type": "input_value",
            "name": "speed2",
            "check": "Number"
        }
    ],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#3498DB",
    "tooltip": "iBIT V3 › DC Motor\nDrive both motors in the same direction with separate speeds.",
    "helpUrl": ""
},
{
    "type": "ibit_v3_turn",
    "message0": "Turn %1 speed %2",
    "args0": [
        {
            "type": "field_dropdown",
            "name": "dir",
            "options": [
                [
                    "Left",
                    "LEFT"
                ],
                [
                    "Right",
                    "RIGHT"
                ]
            ]
        },
        {
            "type": "input_value",
            "name": "speed",
            "check": "Number"
        }
    ],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#3498DB",
    "tooltip": "iBIT V3 › DC Motor\nTurn left or right by running one motor and stopping the other.",
    "helpUrl": ""
},
{
    "type": "ibit_v3_spin",
    "message0": "Spin %1 speed %2",
    "args0": [
        {
            "type": "field_dropdown",
            "name": "dir",
            "options": [
                [
                    "Left",
                    "LEFT"
                ],
                [
                    "Right",
                    "RIGHT"
                ]
            ]
        },
        {
            "type": "input_value",
            "name": "speed",
            "check": "Number"
        }
    ],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#3498DB",
    "tooltip": "iBIT V3 › DC Motor\nSpin in place by driving the motors in opposite directions.",
    "helpUrl": ""
},
{
    "type": "ibit_v3_motor_stop",
    "message0": "Motor Stop",
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#3498DB",
    "tooltip": "iBIT V3 › DC Motor\nStop both motors.",
    "helpUrl": ""
},
// Older projects use channel numbers shared with iBIT V2A-X.
{
    "type": "ibit_servo",
    "message0": "Servo %1 Degree %2",
    "args0": [
        {
            "type": "field_dropdown",
            "name": "ch",
            "options": [
                [
                    "1",
                    "SV1"
                ],
                [
                    "2",
                    "SV2"
                ]
            ]
        },
        {
            "type": "input_value",
            "name": "angle",
            "check": "Number"
        }
    ],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#3498DB",
    "tooltip": "iBIT V3 › Servo\nSet the servo angle from 0 to 180 degrees.",
    "helpUrl": ""
},
{
    "type": "ibit_servo_stop",
    "message0": "Servo Stop %1",
    "args0": [
        {
            "type": "field_dropdown",
            "name": "ch",
            "options": [
                [
                    "1",
                    "SV1"
                ],
                [
                    "2",
                    "SV2"
                ]
            ]
        }
    ],
    "inputsInline": true,
    "previousStatement": null,
    "nextStatement": null,
    "colour": "#3498DB",
    "tooltip": "iBIT V3 › Servo\nStop sending servo pulses on the selected channel.",
    "helpUrl": ""
},
{
    "type": "ibit_v3_analog_read",
    "message0": "Analog read pin %1",
    "args0": [
      {
        "type": "field_dropdown",
        "name": "pin",
        "options": [
          [ "ADC0", "0" ],
          [ "ADC1", "1" ],
          [ "ADC2", "2" ],
          [ "ADC3", "3" ],
          [ "ADC4", "4" ],
          [ "ADC5", "5" ],
          [ "ADC6", "6" ],
          [ "ADC7", "7" ],
        ]
      }
    ],
    "inputsInline": true,
    "output": "Number",
    "colour": "#138578",
    "tooltip": "iBIT V3 › External ADC\nRead a value from 0 to 4095 on the selected ADC0–ADC7 input.",
    "helpUrl": ""
}].filter(definition => !Blockly.Blocks[definition.type])
);

// Old projects share these IDs with V2A-X. Leave its registrations intact.
for (const name of ['motor1', 'motor2', 'turn', 'spin', 'motor_stop', 'analog_read']) {
    const legacy = 'ibit_' + name;
    if (!Blockly.Blocks[legacy]) Blockly.Blocks[legacy] = Blockly.Blocks['ibit_v3_' + name];
}

(() => {
    const pins = ['P4', 'P8', 'P10', 'P12'].map(pin => [pin, pin]);
    Blockly.defineBlocksWithJsonArray([
        {
            type: 'ibit_v3_servo',
            message0: 'Servo %1 Degree %2',
            args0: [
                { type: 'field_dropdown', name: 'pin', options: pins },
                { type: 'input_value', name: 'angle', check: 'Number' }
            ],
            inputsInline: true,
            previousStatement: null,
            nextStatement: null,
            colour: '#3498DB',
            tooltip: 'iBIT V3 › Servo\nSet the servo angle from 0 to 180 degrees.'
        },
        {
            type: 'ibit_v3_servo_stop',
            message0: 'Servo Stop %1',
            args0: [{ type: 'field_dropdown', name: 'pin', options: pins }],
            previousStatement: null,
            nextStatement: null,
            colour: '#3498DB',
            tooltip: 'iBIT V3 › Servo\nStop sending servo pulses on the selected pin.'
        }
    ]);
})();
