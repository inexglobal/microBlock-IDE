(() => {
    const python = Blockly.Python;
    const generators = python.forBlock || python;

    function read(method, pin) {
        python.definitions_['import_iBIT'] = 'import iBIT';
        return [`iBIT.${method}(iBIT.${pin})`, python.ORDER_FUNCTION_CALL];
    }

    function write(block, method) {
        if (block.isInputOnly()) return 'pass  # P9 (GPIO36) is input-only on ESP32\n';
        const pin = block.getFieldValue('pin');
        python.definitions_['import_iBIT'] = 'import iBIT';
        const value = python.valueToCode(block, 'value', python.ORDER_ATOMIC) || '0';
        return `iBIT.${method}(iBIT.${pin}, ${value})\n`;
    }

    generators.ibit_knob_read = () => read('read_analog', 'P1');
    generators.ibit_gpio_analog_read = block => read('read_analog', block.getFieldValue('pin') || 'P2');
    generators.ibit_gpio_digital_read = block => read('read_digital', block.getFieldValue('pin') || 'P2');
    generators.ibit_gpio_analog_write = block => write(block, 'write_analog');
    generators.ibit_gpio_digital_write = block => write(block, 'write_digital');
})();
