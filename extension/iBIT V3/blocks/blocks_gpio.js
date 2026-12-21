(() => {
    function isESP32() {
        const board = boards.find(item => item.id === boardId);
        return board && board.chip === 'ESP32';
    }

    const readPins = ['P2', 'P8', 'P9', 'P10', 'P12'].map(pin => [pin, pin]);
    const esp32WritePins = ['P2', 'P4', 'P8', 'P10', 'P12'].map(pin => [pin, pin]);
    const writePins = () => isESP32() ? esp32WritePins : readPins;

    // Preserve saved P9/P4 selections across board changes. Rejecting either
    // during XML loading would silently redirect the output to the default P2.
    class WritePinField extends Blockly.FieldDropdown {
        doClassValidation_(value) {
            if (value === 'P9' || value === 'P4') return value;
            return super.doClassValidation_(value);
        }

        doValueUpdate_(value) {
            super.doValueUpdate_(value);
            if (value === 'P9' || value === 'P4') this.selectedOption = [value, value];
        }
    }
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
            args0: [{ type: 'field_number', name: 'NUM', value: 0, min: 0, max: 4095, precision: 1 }],
            output: 'Number',
            colour: red,
            tooltip: 'iBIT V3 › KNOB\nEnter a knob range limit from 0 to 4095.'
        },
        {
            type: 'ibit_knob_max',
            message0: 'Read KNOB scale to %1',
            args0: [{ type: 'input_value', name: 'x', check: 'Number' }],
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
            args0: [{ type: 'field_dropdown', name: 'pin', options: readPins }],
            output: 'Number',
            colour: red,
            tooltip: 'iBIT V3 › GPIO\nRead the selected analog input (0–4095). Reading a pin stops its servo signal.'
        },
        {
            type: 'ibit_gpio_digital_read',
            message0: 'Read digital %1',
            args0: [{ type: 'field_dropdown', name: 'pin', options: readPins }],
            output: ['Number', 'Boolean'],
            colour: red,
            tooltip: 'iBIT V3 › GPIO\nRead the selected digital input (0 or 1). Reading a pin stops its servo signal.'
        }
    ]);

    function updateWarning(block) {
        block.setWarningText(block.getWriteWarning(), 'ibit_gpio_write');
    }

    function writeBlock(mode, check, tooltip) {
        return {
            getWriteWarning: function () {
                const pin = this.getFieldValue('pin');
                if (writePins().some(option => option[1] === pin)) return null;
                return pin === 'P9'
                    ? 'P9 (GPIO36) is input-only on ESP32. Write skipped. Select P4 (GPIO27) or another output.'
                    : 'P4 is unavailable on this board. Write skipped. Select another output.';
            },
            init: function () {
                this.appendDummyInput().appendField('Write ' + mode)
                    .appendField(new WritePinField(writePins), 'pin');
                this.appendValueInput('value').setCheck(check).appendField('value');
                this.setInputsInline(true);
                this.setPreviousStatement(true);
                this.setNextStatement(true);
                this.setColour(red);
                this.setTooltip('iBIT V3 › GPIO\n' + tooltip + ' Writing to a pin replaces its servo signal.');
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
                block.getField('pin').getOptions(false);
                updateWarning(block);
            }
        }
    }
})();
