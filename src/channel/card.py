"""Картинка для поста: карточка товара как на сайте (вердикт, цена и норма, полоска «из чего цена»).

Подписи на двух языках: сначала узбекский (новый латинский алфавит), под ним русский.
Рисуется matplotlib со шрифтом DejaVu Sans (есть в matplotlib, знает кириллицу и ş ç ö ğ) — одинаково на любой машине.
"""
import io

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyBboxPatch, Rectangle  # noqa: E402

# Палитра сайта (frontend/src/app/globals.css)
INK, MUTED, LINE, PAGE = "#14213d", "#5b6678", "#dde3ea", "#f4f6f9"
TONES = {  # статус -> (основной цвет, мягкий фон)
    "green": ("#1e7b45", "#e6f4ec"),
    "yellow": ("#a86a12", "#fdf3e1"),
    "red": ("#b42318", "#fdecea"),
    "stale": ("#5b6678", "#eef1f5"),  # нет торгов на последней неделе — как приглушённые карточки на сайте
}
RED, RED_HATCH = "#b42318", "#d8574c"
W, H = 1200, 675


def _text(ax, x, y, s, size, color=INK, weight="normal", **kw):
    return ax.text(x, y, s, fontsize=size, color=color, fontweight=weight, va="top", ha="left",
                   family="DejaVu Sans", **kw)


def _width(fig, artist) -> float:
    """Ширина текста в пикселях картинки."""
    return artist.get_window_extent(renderer=fig.canvas.get_renderer()).width


def draw_card(c: dict) -> bytes:
    """c — тексты и числа карточки (см. telegram.card_content). Возвращает PNG."""
    tone, soft = TONES[c["status"]]
    fig = plt.figure(figsize=(W / 100, H / 100), dpi=100)
    fig.patch.set_facecolor(PAGE)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, W)
    ax.set_ylim(H, 0)
    ax.axis("off")

    # карточка с цветной полосой слева
    ax.add_patch(FancyBboxPatch((30, 30), W - 60, H - 60, boxstyle="round,pad=0,rounding_size=22",
                                facecolor="white", edgecolor=LINE, linewidth=1.5))
    ax.add_patch(Rectangle((30, 52), 7, H - 104, facecolor=tone, edgecolor="none"))

    x = 80
    _text(ax, x, 62, c["meta_uz"], 15, MUTED)
    _text(ax, x, 88, c["meta_ru"], 15, MUTED)

    # чип статуса
    chip = _text(ax, x + 34, 130, c["chip"], 15, tone, "bold", zorder=4)
    chip_w = _width(fig, chip)
    ax.add_patch(FancyBboxPatch((x, 122), chip_w + 52, 38, boxstyle="round,pad=0,rounding_size=19",
                                facecolor=soft, edgecolor="none", zorder=3))
    ax.add_patch(plt.Circle((x + 19, 141), 6, color=tone, zorder=4))

    # вердикт: узбекский крупно, русский под ним
    _text(ax, x, 178, c["title_uz"], 40, tone, "bold")
    _text(ax, x, 236, c["title_ru"], 28, tone, "bold")

    # цена и норма
    _text(ax, x, 292, c["now_uz"], 19, INK)
    _text(ax, x, 324, c["now_ru"], 19, INK)

    # полоска «из чего цена»
    _text(ax, x, 384, c["split_title"], 15, MUTED)
    bar_x, bar_y, bar_w, bar_h = x, 416, W - 2 * x, 58
    ok, extra = c["ok"], c["extra"]
    ok_w = bar_w * ok / 100
    bar = FancyBboxPatch((bar_x, bar_y), bar_w, bar_h, boxstyle="round,pad=0,rounding_size=8",
                         facecolor=RED if extra else TONES["green"][0], edgecolor="none")
    ax.add_patch(bar)
    if extra:
        hatched = Rectangle((bar_x + ok_w, bar_y), bar_w - ok_w, bar_h, facecolor=RED,
                            hatch="///", edgecolor=RED_HATCH, linewidth=0)
        ax.add_patch(hatched)
        hatched.set_clip_path(bar)  # скруглённый правый край, как у полоски на сайте
        ax.add_patch(FancyBboxPatch((bar_x, bar_y), ok_w, bar_h, boxstyle="round,pad=0,rounding_size=8",
                                    facecolor=TONES["green"][0], edgecolor="none"))
        ax.add_patch(Rectangle((bar_x + ok_w - 10, bar_y), 10, bar_h, facecolor=TONES["green"][0], edgecolor="none"))
        ax.add_patch(Rectangle((bar_x + ok_w, bar_y), 3, bar_h, facecolor="white", edgecolor="none"))
        if bar_w - ok_w >= 48:  # узкий кусок — без числа внутри, оно есть в легенде
            label_x = bar_x + ok_w + (bar_w - ok_w) / 2
            ax.text(label_x, bar_y + bar_h / 2, str(extra), fontsize=18, color="white", fontweight="bold",
                    ha="center", va="center", family="DejaVu Sans")
    ax.text(bar_x + 18, bar_y + bar_h / 2, str(ok), fontsize=18, color="white", fontweight="bold",
            ha="left", va="center", family="DejaVu Sans")

    # легенда
    ly = 500
    ax.add_patch(plt.Circle((x + 8, ly + 11), 8, color=TONES["green"][0]))
    _text(ax, x + 26, ly, f"{ok}  {c['ok_uz']} · {c['ok_ru']}", 15, INK)
    if extra:
        ax.add_patch(plt.Circle((x + 8, ly + 45), 8, color=RED))
        _text(ax, x + 26, ly + 34, f"{extra}  {c['extra_uz']} · {c['extra_ru']}", 15, INK)

    ax.text(W - 80, H - 78, "Fair Bazar", fontsize=18, color=INK, fontweight="bold", ha="right", va="top",
            family="DejaVu Sans")

    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=100, facecolor=fig.get_facecolor())
    plt.close(fig)
    return buf.getvalue()
