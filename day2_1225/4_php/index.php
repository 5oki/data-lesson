<?php
// index.php : サーバ側（PHP）で LOD を取得して、HTML を組み立てて返す
//
// 前回（12/18）の JavaScript 版（day1_1218/2_web/）は「ブラウザ」が Wikidata に問い合わせました。
// この PHP 版は「サーバ」が Wikidata に問い合わせ、できあがった HTML だけをブラウザに返します。
// 起動方法（ターミナルで）:  php -S 0.0.0.0:8000 -t day2_1225/4_php

// ---------- 1. フォームから送られた値を受け取る ----------
$name = filter_input(INPUT_GET, 'name', FILTER_UNSAFE_RAW);
$name = $name ? trim(preg_replace('/["\'\\\\<>{}\s]/u', '', $name)) : '';

$rows = [];
$error = '';
$query = '';

// ---------- 2. 名前が入力されていれば、Wikidata に SPARQL を送る ----------
if ($name !== '') {
    $query = <<<SPARQL
SELECT ?work ?workLabel ?date WHERE {
  ?person rdfs:label "{$name}"@ja ;
          wdt:P31 wd:Q5 .
  { ?work wdt:P50 ?person . } UNION { ?work wdt:P170 ?person . }
  OPTIONAL { ?work wdt:P577 ?date . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "ja,en". }
}
ORDER BY ?date
LIMIT 50
SPARQL;
    // wdt:P50 = 著者, wdt:P170 = 作者（美術作品など）, wdt:P577 = 出版日

    $url = 'https://query.wikidata.org/sparql?format=json&query=' . urlencode($query);
    $context = stream_context_create([
        'http' => [
            'header'  => "User-Agent: library-lesson-php/1.0 (educational use)\r\nAccept: application/sparql-results+json\r\n",
            'timeout' => 60,
        ],
    ]);
    $json = @file_get_contents($url, false, $context);

    if ($json === false) {
        $error = 'Wikidata からデータを取得できませんでした。少し待ってから再度お試しください。';
    } else {
        // JSON（文字列）を PHP の配列に変換する
        $data = json_decode($json, true);
        $rows = $data['results']['bindings'] ?? [];
    }
}

// 画面に出す値は、必ず htmlspecialchars でエスケープする（サーバ構築ハンズオンの process.php と同じ）
function h($value) {
    return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
}
?>
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <title>LOD 作品リスト（PHP 版）</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="container">
        <h2>LOD 作品リスト（PHP 版）</h2>
        <form action="index.php" method="GET">
            <label for="name">人物名（日本語）を入力してください：</label>
            <input type="text" id="name" name="name" value="<?php echo h($name ?: '夏目漱石'); ?>" required>
            <button type="submit">Wikidata で調べる</button>
        </form>

        <?php if ($error): ?>
            <p class="error"><?php echo h($error); ?></p>
        <?php elseif ($name !== ''): ?>
            <h3>「<?php echo h($name); ?>」の作品：<?php echo count($rows); ?> 件</h3>
            <?php if (count($rows) === 0): ?>
                <p>見つかりませんでした。Wikidata 上の日本語ラベルと表記が一致しているか確認してください。</p>
            <?php else: ?>
                <table>
                    <tr><th>年</th><th>作品</th></tr>
                    <?php foreach ($rows as $row): ?>
                        <tr>
                            <!-- 日付は文字列で届くので、先頭 4 文字（年）だけ取り出す -->
                            <td><?php echo h(isset($row['date']) ? substr($row['date']['value'], 0, 4) : ''); ?></td>
                            <td><a href="<?php echo h($row['work']['value']); ?>" target="_blank"><?php echo h($row['workLabel']['value']); ?></a></td>
                        </tr>
                    <?php endforeach; ?>
                </table>
            <?php endif; ?>
            <details>
                <summary>サーバが送信した SPARQL を見る</summary>
                <pre><?php echo h($query); ?></pre>
            </details>
        <?php endif; ?>

        <p class="note">このページは、ブラウザで「ページのソースを表示」しても SPARQL を送るプログラムは見えません。
        問い合わせはサーバ（Codespaces）の中で行われ、結果の HTML だけが届いているからです。</p>
    </div>
</body>
</html>
