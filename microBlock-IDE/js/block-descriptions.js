// Shared descriptions for blocks whose board definition has no tooltip.
// A board or extension can supply its own text, including a live callback.
const defaultBlockDescription = (() => {
    const descriptions = {
        // Program flow and operators
        controls_on_start: "Run these blocks once when the board starts or resets.",
        controls_forever_no_connect: "Repeat these blocks after the startup code finishes.",
        controls_forever: "Run the enclosed blocks over and over until the loop exits.",
        controls_wait: "Pause for the specified number of seconds before running the next block.",
        controls_wait_ms: "Pause for the specified number of milliseconds. 1000 milliseconds equal one second.",
        controls_wait_us: "Pause for the specified number of microseconds. 1000 microseconds equal one millisecond.",
        controls_wait_until: "Wait until the condition becomes true, then run the next block.",
        while_loop: "Check the condition before each pass. Repeat the enclosed blocks while it is true.",
        controls_if: "Run the blocks under the first condition that is true. Use else for the remaining cases.",
        controls_whileUntil: "Repeat while the condition is true, or until it becomes true, depending on the selected mode.",
        controls_for: "Count from the starting value to the ending value by the chosen step. Run the enclosed blocks at each step.",
        controls_flow_statements: "Use break to exit the loop or continue to skip to its next pass.",
        math_map: "Convert a value from one range to another in the same proportion. The input limits must be different.",
        math_number: "Enter a number to use in a calculation or as a block input.",
        math_arithmetic: "Calculate the result of applying the selected operation to the two inputs.",
        math_trig: "Calculate the selected trigonometric function using angles in degrees.",
        math_change: "Add the given amount to the current value of the variable.",
        logic_compare: "Return true if the two inputs satisfy the selected comparison.",
        logic_operation: "Combine two conditions using the selected logical operation.",
        text: "Enter text to use as a message or as a block input.",
        procedures_callnoreturn: "Run the selected function with the supplied inputs.",
        procedures_callreturn: "Run the selected function and use the value it returns.",

        // Project files, tasks and power
        import: "Load the selected project file as a module so its code is available to this program.",
        call_import: "Call a function from another project file using the supplied inputs.",
        print: "Send the value to the terminal on a new line.",
        send_into_source: "Send a value to the dashboard. Use the same source name in the dashboard widget.",
        run_in_background: "Run these blocks in a separate thread while the main program continues.",
        is_woke_from_deep_sleep: "Return true if the board restarted after waking from deep sleep.",
        rtc_sync_ntp: "Set the board clock from an NTP time server. Connect to the network first.",
        external_rtc_get_microsecond: "Read the fraction of a second reported by the external real-time clock.",

        // Pins and interrupts
        pin_analog_read: "Read the selected analog input as a number from 0 to 4095.",
        pin_analog_write: "Set the PWM output from 0 to 1023. A larger value keeps the signal HIGH for more of each cycle.",
        pin_attach_interrupt: "Run the enclosed blocks when the selected pin meets the interrupt condition.",
        pin_detach_interrupt: "Stop the selected pin from triggering its interrupt handler.",
        pin_digital_read: "Read the selected pin. Return 0 for LOW or 1 for HIGH.",
        pin_digital_write: "Set the selected output pin to LOW (0) or HIGH (1).",
        pin_mode: "Configure the selected pin for input or output.",
        pin_pulse_in: "Measure the length of a HIGH or LOW pulse. Both the result and the timeout are in microseconds.",
        pin_pwm_write: "Set the PWM duty on the selected pin from 0 (always LOW) to 1023 (always HIGH).",
        pin_shift_in: "Read one byte from the data pin, one bit per clock pulse, in the selected bit order.",
        pin_shift_out: "Send one byte through the data pin, one bit per clock pulse, in the selected bit order.",
        pin_touch_read: "Read the raw capacitive touch value on the selected pin. Compare it with a threshold to detect a touch.",

        // Sensors and switches
        analog_view: "Show live readings from A0 through A10. Press and release SW1 to resume the program.",
        dht_read: "Read temperature in °C or relative humidity in percent from the selected DHT sensor.",
        ds18x20_read: "Read the temperature in °C from a DS18x20 sensor on the selected pin.",
        sensor_light: "Read the ambient light level as a percentage. A higher value means more light.",
        sensor_microphone: "Read the microphone sound level as a value from 0 to 4095.",
        sensor_temp: "Read the temperature in °C from the onboard sensor.",
        switch_get_value: "Return 1 when the selected switch is pressed and 0 when it is released.",
        switch_is_press: "Return true while the selected switch is held down.",
        switch_is_release: "Return true while the selected switch is released.",
        switch_on_press: "Run these blocks when the selected switch is pressed.",
        switch_on_pressed: "Run these blocks after the selected switch is pressed and released.",
        switch_on_release: "Run the enclosed blocks when the selected switch is released.",
        usb_off: "Turn off power to the USB output port.",
        usb_on: "Turn on power to the USB output port.",
        usb_toggle: "Switch USB output power from on to off or from off to on.",

        // Serial communication
        serial_available: "Return the number of bytes waiting in the serial input buffer.",
        serial_begin: "Start serial communication at the selected baud rate. Use the same rate on both devices.",
        serial_print: "Send a value as text over the serial port without starting a new line.",
        serial_println: "Send a value as text over the serial port and start a new line.",
        serial_read_number: "Read the next whole number from incoming serial text.",
        serial_read_number_float: "Read the next number from incoming serial text, including any decimal part.",
        serial_read_string: "Read incoming serial data as text until the read times out.",
        serial_set_timeout: "Set how many milliseconds serial reads wait for incoming data.",

        // Buzzer and LED matrix
        buzzer_notes: "Play the selected notes on the buzzer for the chosen duration.",
        buzzer_tone: "Play a tone at the given frequency in hertz for the specified number of seconds.",
        buzzer_volume: "Set the buzzer volume from 0% (silent) to 100% (loudest).",
        make_note: "Choose the notes to play with the buzzer.",
        display_begin: "Initialize the built-in LED matrix before displaying text or drawing pixels.",
        display_begin_draw: "Start a drawing. Use display end draw after setting the pixels.",
        display_end_draw: "Show the changes made since display begin draw on the LED matrix.",
        display_custom: "Show the pattern you draw on the LED matrix.",
        display_dot_hide: "Turn off the pixel at the given x and y coordinates.",
        display_dot_show: "Light the pixel at the given x and y coordinates.",
        display_show: block => {
            if (!block.getInput("value")) return "Send the drawing buffer to the screen.";
            return block.getInput("color")
                ? "Show one character in the selected color. Use display scroll for longer messages."
                : "Show up to two characters on the LED matrix. Use display scroll for longer messages.";
        },
        display_show2x5: "Show up to two digits on the LED matrix in the selected color.",
        display_show4x8: "Show up to four digits on the LED matrix.",
        display_show_number: "Show a number on the LED matrix.",
        display_scroll: "Scroll a message across the LED matrix so longer text can be read.",
        display_left_show: "Show a number on the left side of the LED matrix.",
        display_right_show: "Show a number on the right side of the LED matrix.",
        display_plot: "Show a value as a graph on the LED matrix.",
        display_clear: "Turn off every pixel on the LED matrix.",

        // Motion sensors and gamepads
        gamepad_is_connected: "Return true if a gamepad is connected to the board.",
        gamepad_forget_keys: "Clear saved Bluetooth pairing keys. Pair the gamepad again to reconnect.",
        gamepad_enable_new_bluetooth_connections: "Allow or block new Bluetooth gamepad connections.",
        gamepad_axis: "Read the selected joystick, accelerometer or gyroscope axis on the gamepad.",
        gamepad_button_is_press: "Return true while the selected gamepad button is held down.",
        gamepad_temperature: "Read the temperature reported by the gamepad.",
        gamepad_battery_level: "Read the battery level reported by the connected gamepad.",
        imu_update: "Refresh the motion sensor readings before using them.",
        imu_on_gesture: "Run the blocks inside when the board detects the selected gesture.",
        imu_is_gesture: "Return true if the board detects the selected gesture.",
        imu_acceleration: "Read acceleration along the selected axis in thousandths of Earth's gravity (mg).",
        imu_compass_heading: "Read the compass direction in degrees clockwise from north.",
        imu_rotation: "Read the selected tilt angle of the board in degrees.",
        imu_magnetic_force: "Read the magnetic field along the selected axis in microteslas (µT).",
        imu_calibrate_compass: "Calibrate the compass to improve heading measurements.",
        imu_raw_gyro: "Read how fast the board rotates around the selected axis in degrees per second.",

        // Motors and servos
        motor1: "Set the speed of the selected motor.",
        motor2: "Set the speeds of motors 1 through 4 independently.",
        motor_forward: "Drive forward at the chosen power for the specified number of seconds.",
        motor_backward: "Drive backward at the chosen power for the specified number of seconds.",
        motor_turn_left: "Turn left at the chosen power for the specified number of seconds.",
        motor_turn_right: "Turn right at the chosen power for the specified number of seconds.",
        motor_spin_left: "Spin in place to the left for the specified number of seconds.",
        motor_spin_right: "Spin in place to the right for the specified number of seconds.",
        motor_slide_left: "Move sideways to the left for the specified number of seconds without turning.",
        motor_slide_right: "Move sideways to the right for the specified number of seconds without turning.",
        motor_move: "Start the selected movement. Use a stop block to end it.",
        motor_move2: "Drive forward or backward with separate speeds for the two motors.",
        motor_move_4wd: "Drive all four wheels in the selected direction at the chosen speed.",
        motor_move2_4wd: "Drive forward or backward with separate speeds for the left and right wheels.",
        motor_wheel: "Set the power of each drive wheel independently.",
        motor_stop: block => block.getField("n") ? "Stop the selected motor or group of motors." : "Stop the drive motors.",
        motor_set_pwm: "Set the motor PWM frequency in hertz. This controls how often the power pulses repeat.",
        motor_move_mecanum: "Start the selected movement with mecanum wheels. Use the mecanum stop block to end it.",
        motor_mecanum_wheel: "Set the power of each of the four mecanum wheels independently.",
        motor_stop_mecanum: "Stop all four mecanum wheels.",
        motor_mecanum_forward: "Drive the mecanum robot forward for the specified number of seconds.",
        motor_mecanum_backward: "Drive the mecanum robot backward for the specified number of seconds.",
        motor_mecanum_turn_left: "Turn the mecanum robot left for the specified number of seconds.",
        motor_mecanum_turn_right: "Turn the mecanum robot right for the specified number of seconds.",
        motor_mecanum_spin_left: "Spin the mecanum robot in place to the left for the specified number of seconds.",
        motor_mecanum_spin_right: "Spin the mecanum robot in place to the right for the specified number of seconds.",
        motor_mecanum_slide_left: "Slide the mecanum robot left without turning for the specified number of seconds.",
        motor_mecanum_slide_right: "Slide the mecanum robot right without turning for the specified number of seconds.",
        motor_mecanum_diagonal_left: "Move the mecanum robot diagonally to the left for the specified number of seconds.",
        motor_mecanum_diagonal_right: "Move the mecanum robot diagonally to the right for the specified number of seconds.",
        turn: "Turn the robot left or right at the chosen speed.",
        spin: "Spin the robot in place to the left or right at the chosen speed.",
        external_servo: "Move the servo on the selected output to the target angle in degrees.",
        servo_write: "Set the angle of the servo on the selected pin from 0 to 180 degrees.",
        ibit_motor1: "Set the direction and speed of motor 1 or 2.",
        ibit_motor2: "Drive both motors in the same direction with separate speeds for the left and right wheels.",
        ibit_turn: "Turn left or right by running one motor and stopping the other.",
        ibit_spin: "Spin in place by driving the motors in opposite directions.",
        ibit_servo: "Set the servo angle on the selected channel from 0 to 180 degrees.",
        ibit_servo_stop: "Stop sending servo pulses on the selected channel.",
        ibit_analog_read: "Read a value from 0 to 4095 on the selected external analog input (ADC0–ADC7).",

        // Selectable LED strips on the robot controller.
        rgbled_set_color: "Set the color of one numbered LED. Use RGBLED show to apply it.",
        rgbled_fill_color: "Set all LEDs on the selected strip to one color. Use RGBLED show to apply it."
    };

    for (const [prefix, clock] of [["rtc", "board clock"], ["external_rtc", "external real-time clock"]]) {
        descriptions[prefix + "_set_time"] = `Set the date and time on the ${clock}.`;
        const parts = {
            year: "year", month: "month (1–12)", day: "day of the month (1–31)",
            hour: "hour (0–23)", min: "minute (0–59)", sec: "second (0–59)"
        };
        for (const [field, label] of Object.entries(parts)) {
            descriptions[prefix + "_get_" + field] = `Read the ${label} from the ${clock}.`;
        }
    }

    for (const [prefix, name, count] of [["rgbled", "RGBLED", 4], ["sled", "SLED", 3], ["gerora", "Gerora", 6]]) {
        const show = `Use ${name} show to apply the change.`;
        descriptions[prefix + "_setup"] = `Initialize the ${count} LEDs at 50% brightness.`;
        descriptions[prefix + "_set_color1"] = `Choose a color for one LED (0–${count - 1}). ${show}`;
        descriptions[prefix + "_set_color2"] = `Mix red, green and blue for one LED (0–${count - 1}). ${show}`;
        descriptions[prefix + "_fill_color1"] = `Set all LEDs to the selected color. ${show}`;
        descriptions[prefix + "_fill_color2"] = `Mix red, green and blue for all LEDs. ${show}`;
        descriptions[prefix + "_show"] = "Send the prepared colors to the LEDs.";
        descriptions[prefix + "_clear"] = `Set every LED to black. ${show}`;
        descriptions[prefix + "_rainbow"] = "Cycle through rainbow colors. Increase the delay in milliseconds to slow the effect.";
        descriptions[prefix + "_set_brightness"] = "Set the brightness of subsequent colors as a percentage.";
    }

    return block => {
        if (!Object.prototype.hasOwnProperty.call(descriptions, block.type)) return "";
        const description = descriptions[block.type];
        return typeof description === "function" ? description(block) : description;
    };
})();
