(() => {
    const python = Blockly.Python;
    const generators = python.forBlock || python;

    function read(method, pin) {
        python.definitions_['import_iBIT'] = 'import iBIT';
        return [`iBIT.${method}(iBIT.${pin})`, python.ORDER_FUNCTION_CALL];
    }

    function write(block, method) {
        const warning = block.getWriteWarning();
        if (warning) return `pass  # ${warning}\n`;
        const pin = block.getFieldValue('pin');
        python.definitions_['import_iBIT'] = 'import iBIT';
        const value = python.valueToCode(block, 'value', python.ORDER_ATOMIC) || '0';
        return `iBIT.${method}(iBIT.${pin}, ${value})\n`;
    }

    generators.ibit_knob_read = () => read('read_analog', 'P1');
    generators.ibit_knob_limit = block => [String(block.getFieldValue('NUM')), python.ORDER_ATOMIC];

    generators.ibit_knob_max = block => {
        python.definitions_['import_iBIT'] = 'import iBIT';
        const x = python.valueToCode(block, 'x', python.ORDER_ATOMIC) || '100';
        return [`iBIT.knob(${x})`, python.ORDER_FUNCTION_CALL];
    };

    generators.ibit_knob_range = block => {
        python.definitions_['import_iBIT'] = 'import iBIT';
        const x = python.valueToCode(block, 'x', python.ORDER_ATOMIC) || '0';
        const y = python.valueToCode(block, 'y', python.ORDER_ATOMIC) || '180';
        return [`iBIT.knob(${x}, ${y})`, python.ORDER_FUNCTION_CALL];
    };

    generators.ibit_gpio_analog_read = block => read('read_analog', block.getFieldValue('pin') || 'P2');
    generators.ibit_gpio_digital_read = block => read('read_digital', block.getFieldValue('pin') || 'P2');
    generators.ibit_gpio_analog_write = block => write(block, 'write_analog');
    generators.ibit_gpio_digital_write = block => write(block, 'write_digital');
})();
