(() => {
    const python = Blockly.Python;
    const generators = python.forBlock || python;
    const value = (block, name, fallback = '0') =>
        python.valueToCode(block, name, python.ORDER_ATOMIC) || fallback;

    function oledCall(method, ...args) {
        python.definitions_['import_ibit_oled'] = 'import ibit_oled';
        return `ibit_oled.${method}(${args.join(', ')})\n`;
    }

    generators.ibit_oled_init = block =>
        oledCall('init', block.getFieldValue('size') === '1' ? 32 : 64);

    generators.ibit_oled_draw_text = block =>
        oledCall('text', value(block, 'text', "''"), value(block, 'x'), value(block, 'y'));

    generators.ibit_oled_draw_line = block =>
        oledCall('line', value(block, 'x1'), value(block, 'y1'), value(block, 'x2'), value(block, 'y2'));

    generators.ibit_oled_draw_rect = block =>
        oledCall('rect', value(block, 'x'), value(block, 'y'), value(block, 'width'),
            value(block, 'height'), block.getFieldValue('fill') === '1' ? 'True' : 'False');

    generators.ibit_oled_fill = () => oledCall('fill', 1);
    generators.ibit_oled_clear = () => oledCall('fill', 0);
    generators.ibit_oled_show = () => oledCall('show');

    generators.ibit_oled_draw_bitmap = block => {
        python.definitions_['import_framebuf'] = 'import framebuf';

        const bitmap = block.getFieldValue('image');
        const x = value(block, 'x');
        const y = value(block, 'y');

        return oledCall('image', `b"${bitmap}"`, x, y);
    };
})();
