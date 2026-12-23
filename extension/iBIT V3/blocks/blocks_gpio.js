(() => {
    const gpioPins = ['P2', 'P4', 'P8', 'P10', 'P12']
        .map(pin => [pin, pin]);

    const red = '#E53935';

    Blockly.defineBlocksWithJsonArray([
        {
            type: 'ibit_knob_read',
            message0: 'Read KNOB',
            output: 'Number',
            colour: red,
            tooltip: 'iBIT V3 › KNOB\nRead the built-in knob (0–4095).'
        },
        {
            type: 'ibit_knob_limit',
            message0: '%1',
            args0: [
                {
                    type: 'field_number',
                    name: 'NUM',
                    value: 0,
                    min: 0,
                    max: 4095,
                    precision: 1
                }
            ],
            output: 'Number',
            colour: red,
            tooltip: 'iBIT V3 › KNOB\nEnter a knob range limit from 0 to 4095.'
        },
        {
            type: 'ibit_knob_max',
            message0: 'Read KNOB scale to %1',
            args0: [
                { type: 'input_value', name: 'x', check: 'Number' }
            ],
            inputsInline: true,
            output: 'Number',
            colour: red,
            tooltip: 'iBIT V3 › KNOB\nScale the knob reading from 0 to the selected maximum (0–4095).'
        },
        {
            type: 'ibit_knob_range',
            message0: 'Read KNOB scale from %1 to %2',
            args0: [
                { type: 'input_value', name: 'x', check: 'Number' },
                { type: 'input_value', name: 'y', check: 'Number' }
            ],
            inputsInline: true,
            output: 'Number',
            colour: red,
            tooltip: 'iBIT V3 › KNOB\nScale the knob reading from the first value to the second (0–4095). Swap them to reverse the direction.'
        },
        {
            type: 'ibit_gpio_analog_read',
            message0: 'Read analog %1',
            args0: [
                {
                    type: 'field_dropdown',
                    name: 'pin',
                    options: gpioPins
                }
            ],
            output: 'Number',
            colour: red,
            tooltip: 'iBIT V3 › GPIO\nRead the selected analog input (0–4095). Reading a pin stops its servo signal.'
        },
        {
            type: 'ibit_gpio_digital_read',
            message0: 'Read digital %1',
            args0: [
                {
                    type: 'field_dropdown',
                    name: 'pin',
                    options: gpioPins
                }
            ],
            output: ['Number', 'Boolean'],
            colour: red,
            tooltip: 'iBIT V3 › GPIO\nRead the selected digital input (0 or 1). Reading a pin stops its servo signal.'
        },
        {
            type: 'ibit_gpio_analog_write',
            message0: 'Write analog %1 value %2',
            args0: [
                {
                    type: 'field_dropdown',
                    name: 'pin',
                    options: gpioPins
                },
                {
                    type: 'input_value',
                    name: 'value',
                    check: 'Number'
                }
            ],
            inputsInline: true,
            previousStatement: null,
            nextStatement: null,
            colour: red,
            tooltip: 'iBIT V3 › GPIO\nSet PWM duty from 0 to 1023. Writing to a pin replaces its servo signal.'
        },
        {
            type: 'ibit_gpio_digital_write',
            message0: 'Write digital %1 value %2',
            args0: [
                {
                    type: 'field_dropdown',
                    name: 'pin',
                    options: gpioPins
                },
                {
                    type: 'input_value',
                    name: 'value',
                    check: ['Number', 'Boolean']
                }
            ],
            inputsInline: true,
            previousStatement: null,
            nextStatement: null,
            colour: red,
            tooltip: 'iBIT V3 › GPIO\nWrite 0 (LOW) or 1 (HIGH). Writing to a pin replaces its servo signal.'
        }
    ]);
})();
