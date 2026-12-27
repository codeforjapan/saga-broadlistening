"""半角カナ（U+FF61〜U+FF9F）だけの補助フォントを作る（#332）

63文字を1ファイルにまとめ、前後が空いて見える「ﾞ」「ﾟ」の幅を詰める。
補助フォントが必要な理由は ../fonts.css を参照。

元の TTF は https://github.com/google/fonts の次の場所から取得する。
今のファイルはコミット ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9 のものから作った。
  ofl/zenmarugothic/ZenMaruGothic-Bold.ttf
  ofl/notosansjp/NotoSansJP[wght].ttf
  ofl/notoserifjp/NotoSerifJP[wght].ttf

使い方:
  pip install fonttools brotli
  python build-half-width-kana-fonts.py 入力.ttf 出力.woff2
"""

import sys

from fontTools import subset
from fontTools.ttLib import TTFont

HALF_WIDTH_KANA = range(0xFF61, 0xFFA0)
SOUND_MARKS = (0xFF9E, 0xFF9F)  # ﾞ ﾟ
SHIFT = 90  # 点を左に寄せる量（1em = 1000）
WIDTH = 200  # 文字幅（元は 500）。160 まで詰めると「ｶﾞ」の点が本体にくっつく


def tighten_sound_marks(font: TTFont) -> None:
    cmap = font.getBestCmap()
    for code in SOUND_MARKS:
        name = cmap[code]
        glyph = font["glyf"][name]
        glyph.coordinates.translate((-SHIFT, 0))
        glyph.recalcBounds(font["glyf"])
        font["hmtx"][name] = (WIDTH, glyph.xMin)


def main(source: str, output: str) -> None:
    options = subset.Options(
        layout_features=["*"],
        flavor="woff2",
        # 13・14 はライセンス表記。既定では落ちるので残す
        name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14],
    )
    font = subset.load_font(source, options)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=HALF_WIDTH_KANA)
    subsetter.subset(font)
    tighten_sound_marks(font)
    subset.save_font(font, output, options)


if __name__ == "__main__":
    main(*sys.argv[1:])
