// script.js : LOD（Wikidata・ジャパンサーチ）に SPARQL を送り、結果をページに表示する
//
// JavaScript（ブラウザ）では fetch(...) でデータを取得します。
// 次回は、同じことを Python（Codespaces）の requests.get(...) で行います。

const WIKIDATA_ENDPOINT = "https://query.wikidata.org/sparql";
const JPS_ENDPOINT = "https://jpsearch.go.jp/rdf/sparql/";

// ---------- データ型の確認（ブラウザの開発者ツール → Console に表示されます） ----------
// Python の str / int・float / bool は、JavaScript では string / number / boolean と呼びます
console.log(typeof "hello");   // string
console.log(typeof 50);        // number
console.log(typeof 3.14);      // number（JavaScript は整数と小数を区別しません）
console.log(typeof true);      // boolean
console.log("123" + 1);        // "1231" ← JavaScript は文字列としてつなげてしまいます（このあと Python でも試します）

// ---------- ページ上の部品を取得 ----------
const form = document.getElementById("searchForm");
const input = document.getElementById("personName");
const statusText = document.getElementById("status");
const card = document.getElementById("card");
const worksSection = document.getElementById("worksSection");
const works = document.getElementById("works");
const queryView = document.getElementById("queryView");

// ---------- SPARQL を送って結果（JSON）を受け取る関数 ----------
async function sparql(endpoint, query) {
    const url = endpoint + "?query=" + encodeURIComponent(query) + "&format=json";
    const response = await fetch(url, { headers: { Accept: "application/sparql-results+json" } });
    if (!response.ok) {
        throw new Error("HTTP " + response.status);
    }
    const data = await response.json();
    return data.results.bindings;   // 結果の行のリスト
}

// ---------- Wikidata: 人物の基本情報 ----------
function wikidataQuery(name) {
    // ★やってみよう③: 取得する項目を増やす（例: 職業 wdt:P106、没地 wdt:P20）
    return `
SELECT ?person ?personDescription ?birth ?death ?birthplaceLabel ?image ?ndl WHERE {
  ?person rdfs:label "${name}"@ja ;
          wdt:P31 wd:Q5 .
  OPTIONAL { ?person wdt:P569 ?birth . }
  OPTIONAL { ?person wdt:P570 ?death . }
  OPTIONAL { ?person wdt:P19 ?birthplace . }
  OPTIONAL { ?person wdt:P18 ?image . }
  OPTIONAL { ?person wdt:P349 ?ndl . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "ja,en". }
}
LIMIT 1`;
}

// ---------- ジャパンサーチ: その人物が作者の資料 ----------
function jpsQuery(name) {
    return `
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX schema: <http://schema.org/>
PREFIX chname: <https://jpsearch.go.jp/entity/chname/>
SELECT ?cho ?label ?image WHERE {
  ?cho schema:creator chname:${name} ;
       rdfs:label ?label ;
       schema:image ?image .
}
LIMIT 12`;
}

// ---------- 表の 1 行をつくる小さな関数 ----------
function addRow(table, label, value, link) {
    if (!value) return;                       // 値がなければ行をつくらない
    const tr = document.createElement("tr");
    const th = document.createElement("th");
    const td = document.createElement("td");
    th.textContent = label;
    if (link) {
        const a = document.createElement("a");
        a.href = link;
        a.target = "_blank";
        a.textContent = value;
        td.appendChild(a);
    } else {
        td.textContent = value;
    }
    tr.append(th, td);
    table.appendChild(tr);
}

// ---------- Wikidata の結果を「カード」として表示 ----------
function showCard(name, row) {
    card.innerHTML = "";

    if (row.image) {
        const img = document.createElement("img");
        img.src = row.image.value.replace("http://", "https://") + "?width=400";
        img.alt = name;
        card.appendChild(img);
    }

    const box = document.createElement("div");
    const h2 = document.createElement("h2");
    h2.textContent = name;
    box.appendChild(h2);

    const table = document.createElement("table");
    // 取得した値はすべて文字列。日付は先頭 10 文字（YYYY-MM-DD）だけ取り出す
    addRow(table, "説明", row.personDescription && row.personDescription.value);
    addRow(table, "生年月日", row.birth && row.birth.value.slice(0, 10));
    addRow(table, "没年月日", row.death && row.death.value.slice(0, 10));
    addRow(table, "出生地", row.birthplaceLabel && row.birthplaceLabel.value);
    addRow(table, "Wikidata", row.person.value, row.person.value);
    if (row.ndl) {
        const ndlUrl = "https://id.ndl.go.jp/auth/ndlna/" + row.ndl.value;
        addRow(table, "国立国会図書館典拠", row.ndl.value, ndlUrl);
    }
    box.appendChild(table);
    card.appendChild(box);
    card.hidden = false;
}

// ---------- ジャパンサーチの結果を「ギャラリー」として表示 ----------
function showWorks(rows) {
    works.innerHTML = "";
    for (const row of rows) {
        const a = document.createElement("a");
        a.href = row.cho.value;
        a.target = "_blank";
        const img = document.createElement("img");
        img.src = row.image.value;
        img.alt = row.label.value;
        img.loading = "lazy";
        const span = document.createElement("span");
        span.textContent = row.label.value;
        a.append(img, span);
        works.appendChild(a);
    }
    worksSection.hidden = rows.length === 0;
}

// ---------- 「調べる」ボタンが押されたときの処理 ----------
form.addEventListener("submit", async function (event) {
    event.preventDefault();                       // ページの再読み込みを止める
    // SPARQL の中に入れるので、引用符などの記号は取り除く
    const name = input.value.trim().replace(/["'\\<>{}\s]/g, "");
    if (name === "") return;

    card.hidden = true;
    worksSection.hidden = true;
    statusText.textContent = "Wikidata に問い合わせ中…";

    const q1 = wikidataQuery(name);
    const q2 = jpsQuery(name);
    queryView.textContent = "# Wikidata\n" + q1 + "\n\n# ジャパンサーチ\n" + q2;

    // 1) Wikidata
    try {
        const rows = await sparql(WIKIDATA_ENDPOINT, q1);
        console.log("Wikidata の結果", rows);       // 開発者ツールの Console で中身を確認できます
        if (rows.length === 0) {
            statusText.textContent = "Wikidata に「" + name + "」という日本語ラベルの人物が見つかりませんでした。";
        } else {
            showCard(name, rows[0]);
            statusText.textContent = "ジャパンサーチに問い合わせ中…";
        }
    } catch (error) {
        statusText.textContent = "Wikidata からの取得に失敗しました（" + error.message + "）";
        return;
    }

    // 2) ジャパンサーチ
    try {
        const rows = await sparql(JPS_ENDPOINT, q2);
        console.log("ジャパンサーチの結果", rows);
        showWorks(rows);
        statusText.textContent = rows.length > 0
            ? "取得しました。"
            : "ジャパンサーチに、この名前を作者とする画像つき資料は見つかりませんでした。";
    } catch (error) {
        statusText.textContent = "ジャパンサーチからの取得に失敗しました（" + error.message + "）。Wikidata の結果のみ表示しています。";
    }
});
