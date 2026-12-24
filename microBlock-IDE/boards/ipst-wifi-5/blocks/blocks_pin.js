Blockly.defineBlocksWithJsonArray([
{
  "type": "pin_digital_write",
  "message0": "digital write %1 to pin %2",
  "args0": [
    {
      "type": "input_value",
      "name": "value",
      "check": [
        "Boolean",
        "Number"
      ]
    },
    {
      "type": "field_dropdown",
      "name": "pin",
      "options": [
        [
          "LED",
          "7"
        ],
        [
          "ADC1",
          "2"
        ],
        [
          "ADC2",
          "3"
        ],
        [
          "ADC3",
          "4"
        ],
        [
          "ADC4",
          "5"
        ],
        [
          "ADC5",
          "6"
        ],
        [
          "GPIO8",
          "8"
        ],
        [
          "GPIO9",
          "9"
        ],
        [
          "GPIO10",
          "10"
        ],
      ]
    }
  ],
  "previousStatement": null,
  "nextStatement": null,
  "colour": "#2C3E50",
  "tooltip": "",
  "helpUrl": ""
},
{
  "type": "pin_digital_read",
  "message0": "digital read pin %1",
  "args0": [
    {
      "type": "field_dropdown",
      "name": "pin",
      "options": [
        [
          "ADC1",
          "2"
        ],
        [
          "ADC2",
          "3"
        ],
        [
          "ADC3",
          "4"
        ],
        [
          "ADC4",
          "5"
        ],
        [
          "ADC5",
          "6"
        ],
        [
          "GPIO8",
          "8"
        ],
        [
          "GPIO9",
          "9"
        ],
        [
          "GPIO10",
          "10"
        ],
      ]
    }
  ],
  "output": [
    "Number",
    "Boolean"
  ],
  "colour": "#E67E22",
  "tooltip": "",
  "helpUrl": ""
},
{
  "type": "pin_analog_read",
  "message0": "analog read pin %1",
  "args0": [
    {
      "type": "field_dropdown",
      "name": "pin",
      "options": [
        [
          "KNOB (ADC0)",
          "1"
        ],
        [
          "ADC1",
          "2"
        ],
        [
          "ADC2",
          "3"
        ],
        [
          "ADC3",
          "4"
        ],
        [
          "ADC4",
          "5"
        ],
        [
          "ADC5",
          "6"
        ],
      ]
    }
  ],
  "output": "Number",
  "colour": "#E67E22",
  "tooltip": "",
  "helpUrl": ""
},
{
  "type": "pin_analog_write",
  "message0": "PWM write %1 to pin %2",
  "args0": [
    {
      "type": "input_value",
      "name": "value",
      "check": "Number"
    },
    {
      "type": "field_dropdown",
      "name": "pin",
      "options": [
        [
          "LED",
          "7"
        ],
        [
          "ADC1",
          "2"
        ],
        [
          "ADC2",
          "3"
        ],
        [
          "ADC3",
          "4"
        ],
        [
          "ADC4",
          "5"
        ],
        [
          "ADC5",
          "6"
        ],
        [
          "GPIO8",
          "8"
        ],
        [
          "GPIO9",
          "9"
        ],
        [
          "GPIO10",
          "10"
        ],
      ]
    }
  ],
  "previousStatement": null,
  "nextStatement": null,
  "colour": "#2C3E50",
  "tooltip": "",
  "helpUrl": ""
}
]);