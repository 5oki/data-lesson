# hello.py : ターミナルから実行する、はじめての Python プログラム
# 実行方法（ターミナルで）:  python day1_1218/3_python/hello.py

name = "図書館情報技術論"      # str（文字列）
day = 18                       # int（整数）
minutes = 100.0                # float（小数）
is_hands_on = True             # bool（真偽値）

print("こんにちは、" + name + "！")
print(f"12 月 {day} 日のハンズオン、{minutes} 分です。")
print("ハンズオンですか？ →", is_hands_on)

# それぞれの「データ型」を確認する
for value in [name, day, minutes, is_hands_on]:
    print(value, "→", type(value).__name__)
