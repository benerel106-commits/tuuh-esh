"""Апп-ын icon зурах: хар хөх дэвсгэр, алтан ном, 'ТҮҮХ' бичиг."""
import math
import cairocffi as cairo

NAVY = (0.114, 0.204, 0.380)
GOLD = (0.851, 0.604, 0.118)
CREAM = (0.98, 0.95, 0.88)


def rrect(cx, x, y, w, h, r):
    cx.new_sub_path()
    cx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    cx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    cx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    cx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    cx.close_path()


def draw(size, path, maskable=False):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, size, size)
    cx = cairo.Context(s)
    cx.scale(size / 512, size / 512)
    if maskable:
        cx.rectangle(0, 0, 512, 512)
    else:
        rrect(cx, 0, 0, 512, 512, 112)
    g = cairo.LinearGradient(0, 0, 512, 512)
    g.add_color_stop_rgb(0, 0.16, 0.29, 0.52)
    g.add_color_stop_rgb(1, *NAVY)
    cx.set_source(g)
    cx.fill()

    k = 0.78 if maskable else 1.0  # maskable: safe zone-д багтаахаар жижигрүүлнэ
    cx.translate(256, 256)
    cx.scale(k, k)
    cx.translate(-256, -256)

    # нээлттэй ном
    cx.set_line_join(cairo.LINE_JOIN_ROUND)
    for side in (-1, 1):
        cx.move_to(256, 150)
        cx.curve_to(256 + side * 60, 118, 256 + side * 120, 116, 256 + side * 160, 130)
        cx.line_to(256 + side * 160, 300)
        cx.curve_to(256 + side * 120, 286, 256 + side * 60, 288, 256, 318)
        cx.close_path()
        cx.set_source_rgb(*CREAM)
        cx.fill_preserve()
        cx.set_source_rgb(*GOLD)
        cx.set_line_width(10)
        cx.stroke()
        # хуудасны мөрүүд
        cx.set_line_width(7)
        cx.set_line_cap(cairo.LINE_CAP_ROUND)
        for i in range(4):
            y = 168 + i * 30
            cx.move_to(256 + side * 30, y + 4)
            cx.curve_to(256 + side * 70, y - 12, 256 + side * 110, y - 12, 256 + side * 135, y - 6)
            cx.set_source_rgba(*NAVY, 0.55)
            cx.stroke()
    cx.move_to(256, 150)
    cx.line_to(256, 318)
    cx.set_source_rgb(*GOLD)
    cx.set_line_width(8)
    cx.stroke()

    # бичиг
    cx.select_font_face('DejaVu Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    for text, fs, y, col in (('ТҮҮХ', 92, 418, (1, 1, 1)), ('ЭЕШ', 40, 466, GOLD)):
        cx.set_font_size(fs)
        xb, _, w, *_ = cx.text_extents(text)
        cx.move_to(256 - w / 2 - xb, y)
        cx.set_source_rgb(*col)
        cx.show_text(text)
    s.write_to_png(path)


draw(512, 'icons/icon-512.png')
draw(192, 'icons/icon-192.png')
draw(512, 'icons/maskable-512.png', maskable=True)
print('ok')
