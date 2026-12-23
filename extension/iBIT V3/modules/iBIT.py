import sys
from machine import Pin, PWM, I2C, ADC as PinADC

_ESP32 = sys.platform == "esp32"

if _ESP32:
    # OpenBIT and Mbits edge connector.
    P1, P2, P4, P8, P10, P12 = 32, 33, 27, 4, 14, 15
    P13, P14, P15, P16 = 18, 19, 23, 2
else:
    # Native GPIO numbering on other MicroPython ports.
    P1, P2, P4, P8, P10, P12 = 1, 2, 4, 8, 10, 12
    P13, P14, P15, P16 = 13, 14, 15, 16

class Motor:
    def __init__(self, dir, pwm, forward_logic):
        self.forward_logic = forward_logic
        if not _ESP32:
            # Do not claim GPIOs when importing the module for GPIO blocks.
            self.dir_pin = dir
            self.pwm_pin = pwm
            return
        self.DIR = Pin(dir, Pin.OUT)
        self.PWM = PWM(Pin(pwm, Pin.OUT), freq=1000, duty=0)
        self.PWM.deinit()
        self.PWM.init()
        self.PWM.duty(0)

    def set(self, speed):
        direction = self.forward_logic if speed > 0 else (1 - self.forward_logic)
        duty = int(min(abs(speed), 100) / 100.0 * 1023.0)
        if _ESP32:
            self.DIR.value(direction)
            self.PWM.duty(duty)
        else:
            Pin(self.dir_pin, Pin.OUT).value(direction)
            _write_pwm(self.pwm_pin, 1000, duty)

M1 = Motor(P13, P14, 1)
M2 = Motor(P15, P16, 0)

# GPIO and servo blocks share one PWM channel per active pin.
_pwm = {}


def _release_pwm(pin):
    if pin in _pwm:
        _pwm.pop(pin)[0].deinit()


def _output_pin(pin):
    if _ESP32 and pin in (34, 35, 36, 37, 38, 39):
        raise ValueError("GPIO{} is input-only".format(pin))
    return Pin(pin, Pin.OUT)


def _write_pwm(pin, freq, duty):
    if pin not in _pwm or _pwm[pin][1] != freq:
        _release_pwm(pin)
        output = _output_pin(pin)
        if _ESP32:
            _pwm[pin] = (PWM(output, freq=freq, duty=duty), freq)
            return
        _pwm[pin] = (PWM(output, freq=freq), freq)
    pwm = _pwm[pin][0]
    if _ESP32:
        pwm.duty(duty)
    else:
        pwm.duty_u16(duty * 65535 // 1023)


def read_analog(pin):
    _release_pwm(pin)
    adc = PinADC(Pin(pin, Pin.IN))
    if not _ESP32:
        return adc.read_u16() >> 4
    adc.atten(PinADC.ATTN_11DB)
    adc.width(PinADC.WIDTH_12BIT)
    return adc.read()


def knob(x, y=None):
    if y is None:
        x, y = 0, x
    start = max(0, min(4095, int(x)))
    end = max(0, min(4095, int(y)))
    raw = max(0, min(4095, read_analog(P1)))
    # Round to the nearest integer, including when the range runs backwards.
    return start + (raw * (end - start) + 2047) // 4095


def read_digital(pin):
    _release_pwm(pin)
    return Pin(pin, Pin.IN).value()


def write_analog(pin, value):
    _write_pwm(pin, 1000, max(0, min(1023, int(value))))


def write_digital(pin, value):
    _release_pwm(pin)
    _output_pin(pin).value(1 if value else 0)


class Servo:
    def __init__(self, pin):
        self.pin = pin

    def angle(self, value):
        value = max(0, min(180, value))
        _write_pwm(self.pin, 50, int(25.57 + ((value / 180.0) * 102.3)))

    def stop(self):
        if self.pin in _pwm and _pwm[self.pin][1] == 50:
            _write_pwm(self.pin, 50, 0)
            _release_pwm(self.pin)

# iBIT V3 servo channel mapping.
servos = {
    pin: Servo(pin)
    for pin in (P4, P8, P10, P12)
}

# Keep the channel numbers used by older projects.
SV1 = servos[P4]
SV2 = servos[P8]
SV3 = servos[P10]
SV4 = servos[P12]

ADS7828_ADDR = 0x4A

def ADC(ch):
    i2c = I2C(0, scl=Pin(21), sda=Pin(22), freq=100000)
    i2c.writeto(ADS7828_ADDR, bytes([ ((0, 4, 1, 5, 2, 6, 3, 7)[ch] << 4) | 0x8C ])) # PD=0b11, SD=0b1
    h, l = i2c.readfrom(ADS7828_ADDR, 2)
    return ((h << 8) | l) & 0x0FFF
