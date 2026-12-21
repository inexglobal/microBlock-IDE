# SSD1306 driver adapted from microBlock's OLED extension for iBIT V3.
from micropython import const
import framebuf
from machine import Pin, I2C

# register definitions
SET_CONTRAST = const(0x81)
SET_ENTIRE_ON = const(0xA4)
SET_NORM_INV = const(0xA6)
SET_DISP = const(0xAE)
SET_MEM_ADDR = const(0x20)
SET_COL_ADDR = const(0x21)
SET_PAGE_ADDR = const(0x22)
SET_DISP_START_LINE = const(0x40)
SET_SEG_REMAP = const(0xA0)
SET_MUX_RATIO = const(0xA8)
SET_COM_OUT_DIR = const(0xC0)
SET_DISP_OFFSET = const(0xD3)
SET_COM_PIN_CFG = const(0xDA)
SET_DISP_CLK_DIV = const(0xD5)
SET_PRECHARGE = const(0xD9)
SET_VCOM_DESEL = const(0xDB)
SET_CHARGE_PUMP = const(0x8D)

class SSD1306_I2C(framebuf.FrameBuffer):
    def __init__(self, height):
        # Mbits and OpenBIT share this bus with the iBIT ADC at 0x4A.
        self.i2c = I2C(0, scl=Pin(21), sda=Pin(22), freq=100000)
        self.addr = 0x3C
        self.temp = bytearray(2)
        self.width = 128
        self.height = height
        self.pages = self.height // 8
        self.buffer = bytearray(self.pages * self.width)
        self.write_list = [b"\x40", self.buffer]
        super().__init__(self.buffer, self.width, self.height, framebuf.MONO_VLSB)
        self.init_display()

    def init_display(self):
        for cmd in (
            SET_DISP | 0x00,  # off
            # address setting
            SET_MEM_ADDR,
            0x00,  # horizontal
            # resolution and layout
            SET_DISP_START_LINE | 0x00,
            SET_SEG_REMAP | 0x01,  # column addr 127 mapped to SEG0
            SET_MUX_RATIO,
            self.height - 1,
            SET_COM_OUT_DIR | 0x08,  # scan from COM[N] to COM0
            SET_DISP_OFFSET,
            0x00,
            SET_COM_PIN_CFG,
            0x02 if self.height == 32 else 0x12,
            # timing and driving scheme
            SET_DISP_CLK_DIV,
            0x80,
            SET_PRECHARGE,
            0xF1,
            SET_VCOM_DESEL,
            0x30,  # 0.83*Vcc
            # display
            SET_CONTRAST,
            0xFF,  # maximum
            SET_ENTIRE_ON,  # output follows RAM contents
            SET_NORM_INV,  # not inverted
            # charge pump
            SET_CHARGE_PUMP,
            0x14,
        ):
            self.write_cmd(cmd)
        self.fill(0)
        # Keep the panel off until the first complete frame is ready.
        self._enabled = False

    def show(self):
        self.write_cmd(SET_COL_ADDR)
        self.write_cmd(0)
        self.write_cmd(self.width - 1)
        self.write_cmd(SET_PAGE_ADDR)
        self.write_cmd(0)
        self.write_cmd(self.pages - 1)
        self.i2c.writevto(self.addr, self.write_list)
        if not self._enabled:
            self.write_cmd(SET_DISP | 0x01)
            self._enabled = True

    def write_cmd(self, cmd):
        self.temp[0] = 0x80  # Co=1, D/C#=0
        self.temp[1] = cmd
        self.i2c.writeto(self.addr, self.temp)


_display = None


def init(height=64):
    global _display
    _display = SSD1306_I2C(height)


def _screen():
    if _display is None:
        init()
    return _display


def text(value, x, y):
    _screen().text(str(value), int(x), int(y), 1)


def line(x1, y1, x2, y2):
    _screen().line(int(x1), int(y1), int(x2), int(y2), 1)


def rect(x, y, width, height, fill=False):
    screen = _screen()
    draw = screen.fill_rect if fill else screen.rect
    draw(int(x), int(y), int(width), int(height), 1)


def fill(color):
    _screen().fill(color)


def show():
    _screen().show()
