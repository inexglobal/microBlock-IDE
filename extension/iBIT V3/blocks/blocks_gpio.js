(() => {
    function isESP32() {
        const board = boards.find(item => item.id === boardId);
        return board && board.chip === 'ESP32';
    }

    const readPins = ['P2', 'P8', 'P9', 'P10', 'P12'].map(pin => [pin, pin]);
    // Keep P9 selectable so saved P9 writes cannot silently fall back to P2.
    const writePins = () => readPins.map(([label, pin]) =>
        [pin === 'P9' && isESP32() ? 'P9 (input only)' : label, pin]);
    const red = '#E53935';

    Blockly.defineBlocksWithJsonArray([
        {
            type: 'ibit_knob_read',
            message0: 'Read KNOB P1',
            output: 'Number',
            colour: red,
            tooltip: 'Read the built-in knob on P1 (0–4095).'
        },
        {
            type: 'ibit_gpio_analog_read',
            message0: 'Read analog %1',
            args0: [{ type: 'field_dropdown', name: 'pin', options: readPins }],
            output: 'Number',
            colour: red,
            tooltip: 'Read the selected analog input (0–4095). P8 and P12 share pins with servos 1 and 2.'
        },
        {
            type: 'ibit_gpio_digital_read',
            message0: 'Read digital %1',
            args0: [{ type: 'field_dropdown', name: 'pin', options: readPins }],
            output: ['Number', 'Boolean'],
            colour: red,
            tooltip: 'Read the selected digital input (0 or 1). P8 and P12 share pins with servos 1 and 2.'
        }
    ]);

    function updateWarning(block) {
        block.setWarningText(block.isInputOnly()
            ? 'P9 (GPIO36) is input-only on ESP32. This write is skipped. Select P2, P8, P10 or P12.'
            : null, 'ibit_p9');
    }

    function writeBlock(mode, check, tooltip) {
        return {
            isInputOnly: function () {
                return this.getFieldValue('pin') === 'P9' && isESP32();
            },
            init: function () {
                this.appendDummyInput().appendField('Write ' + mode)
                    .appendField(new Blockly.FieldDropdown(writePins), 'pin');
                this.appendValueInput('value').setCheck(check).appendField('value');
                this.setInputsInline(true);
                this.setPreviousStatement(true);
                this.setNextStatement(true);
                this.setColour(red);
                this.setTooltip(tooltip + ' P8 and P12 share pins with servos 1 and 2.');
            },
            onchange: function (event) {
                if (!this.workspace || this.isInFlyout || event.isUiEvent) return;
                if (event.blockId && event.blockId !== this.id && !(event.ids || []).includes(this.id)) return;
                updateWarning(this);
            }
        };
    }

    Blockly.Blocks.ibit_gpio_analog_write = writeBlock('analog', 'Number', 'Set PWM duty from 0 to 1023.');
    Blockly.Blocks.ibit_gpio_digital_write = writeBlock('digital', ['Number', 'Boolean'], 'Write 0 (LOW) or 1 (HIGH).');

    // Switching boards reloads the extension without a field-change event.
    if (typeof blocklyWorkspace !== 'undefined' && blocklyWorkspace) {
        for (const type of ['ibit_gpio_analog_write', 'ibit_gpio_digital_write']) {
            for (const block of blocklyWorkspace.getBlocksByType(type, false)) {
                const field = block.getField('pin');
                field.getOptions(false);
                field.setValue(field.getValue());
                field.forceRerender();
                updateWarning(block);
            }
        }
    }
})();
