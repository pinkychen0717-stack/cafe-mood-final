import json
import re
from pathlib import Path
import requests
from bs4 import BeautifulSoup

URL = "https://niniyeh.com/cafe-taipei/"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"
}
OUTPUT_PATH = Path("data/cafes.json")
DEFAULT_IMAGE = "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800"

TAIPEI_DISTRICTS = [
    "中正區", "大同區", "中山區", "松山區", "大安區", "萬華區",
    "信義區", "士林區", "北投區", "內湖區", "南港區", "文山區"
]

# 招牌特色：聚焦空間氛圍與店格亮點（避免與下方餐點清單重複）
HIGHLIGHT_KEYWORDS = [
    ("冠軍咖啡", "世界冠軍咖啡"),
    ("莊園精品", "莊園精品豆"),
    ("手沖", "手沖咖啡"),
    ("弦樂", "現場弦樂演奏"),
    ("LIVE BAND", "夜間駐唱"),
    ("深夜", "深夜營業"),
    ("三級古蹟", "古蹟老宅空間"),
    ("老宅", "老宅空間"),
    ("庭園", "日式庭園造景"),
    ("寵物", "寵物友善"),
    ("早午餐", "人氣早午餐"),
    ("甜點", "特色下午茶甜點"),
]

# 推薦餐點：只收錄具體食物與飲品
DISH_KEYWORDS = [
    "牛肉河粉",
    "椰子咖啡",
    "越南咖啡",
    "冰咖啡",
    "肉桂捲",
    "韓式可頌鬆餅",
    "荷蘭小鬆餅",
    "法頌舒芙蕾",
    "舒芙蕾",
    "酪梨早午餐",
    "全天候供應早午餐盤",
    "手作麵包",
    "活力朝食",
    "義式料理",
    "手沖咖啡",
    "自家配方豆",
    "手工餅乾",
]


def fetch_soup(url: str) -> BeautifulSoup | None:
    response = requests.get(url, headers=HEADERS, timeout=15)
    if response.status_code != 200:
        print(f"請求失敗：{url}（狀態碼 {response.status_code}）")
        return None
    response.encoding = response.apparent_encoding
    return BeautifulSoup(response.text, "html.parser")


def detect_area(text: str) -> str:
    for district in TAIPEI_DISTRICTS:
        if district in text:
            return district
    if any(k in text for k in ["赤峰街", "南西", "大直"]):
        return "中山區"
    if any(k in text for k in ["東區", "永康街", "大安", "光復南"]):
        return "大安區"
    if any(k in text for k in ["迪化街", "大稻埕"]):
        return "大同區"
    if any(k in text for k in ["陽明山", "草山", "天母"]):
        return "士林區"
    if any(k in text for k in ["華山"]):
        return "中正區"
    if any(k in text for k in ["小巨蛋"]):
        return "松山區"
    if any(k in text for k in ["大巨蛋", "信義新光", "信義商圈"]):
        return "信義區"
    if any(k in text for k in ["內湖科學園區", "內湖啟航館"]):
        return "內湖區"
    if any(k in text for k in ["南港經貿"]):
        return "南港區"
    if any(k in text for k in ["成都路", "西門"]):
        return "萬華區"
    return "台北市"


def detect_time_limit(text: str) -> str:
    if "不限時" in text:
        return "不限時"
    if any(k in text for k in ["限時用餐", "有用餐時間限制", "有限時"]):
        return "有限時"
    return ""


def detect_outlet(text: str) -> str:
    if any(k in text for k in ["無充電插座", "無插座", "沒有插座", "未提供插座"]):
        return "無插座"
    if any(k in text for k in ["插座", "插電"]):
        return "有插座"
    return ""


def detect_highlights(text: str) -> list[str]:
    found = []
    for keyword, label in HIGHLIGHT_KEYWORDS:
        if keyword in text and label not in found:
            found.append(label)
    return found[:4]


def extract_sentence_for_keyword(full_desc: str, keyword: str) -> str:
    sentences = re.split(r"[，。！!？?\n；;]", full_desc)
    for sentence in sentences:
        clean = re.sub(r"\s+", " ", sentence).strip()
        if keyword in clean and len(clean) >= len(keyword) + 5 and len(clean) <= 42:
            return clean
    return ""


def detect_menu_highlights(full_desc: str) -> list[dict]:
    items = []
    seen_dishes = set()

    for dish in DISH_KEYWORDS:
        if dish not in full_desc:
            continue
        if any(dish in existing or existing in dish for existing in seen_dishes):
            continue

        note = extract_sentence_for_keyword(full_desc, dish)
        seen_dishes.add(dish)
        items.append({
            "item": dish,
            "note": note,
        })
        if len(items) >= 4:
            break

    return items


def classify_moods(text: str, time_limit: str, outlet: str) -> list[str]:
    moods = []
    if time_limit == "不限時" or outlet == "有插座" or any(
        k in text for k in ["Wi-Fi", "安靜", "讀書", "工作", "上班族"]
    ):
        moods.append("讀書工作")
    if any(k in text for k in ["約會", "聊天", "聚會", "甜點", "早午餐", "氣氛", "駐唱"]):
        moods.append("約會聊天")
    if any(k in text for k in ["拍照", "打卡", "網美", "最美", "裝潢", "設計", "旅拍"]):
        moods.append("拍照打卡")
    if any(k in text for k in ["休閒", "放鬆", "悠閒", "老宅", "庭園", "沉澱"]):
        moods.append("休閒放鬆")
    return moods if moods else ["休閒放鬆"]


def clean_trailing_ellipsis(text: str) -> str:
    cleaned = re.sub(r"(\.\.\.|…)+$", "", text.strip()).strip()
    if cleaned and cleaned[-1] not in "。！？!）)」』":
        last_punct = max(
            cleaned.rfind("，"),
            cleaned.rfind("。"),
            cleaned.rfind("！"),
            cleaned.rfind("？"),
            cleaned.rfind("、"),
        )
        if last_punct >= 15:
            cleaned = cleaned[:last_punct]
    if cleaned and cleaned[-1] not in "。！？!":
        cleaned += "。"
    return cleaned


def make_clean_summary(full_desc: str, name: str, max_len: int = 110) -> str:
    raw = clean_trailing_ellipsis(full_desc)
    if not raw:
        return f"{name}，台北特色咖啡廳。"

    sentences = [
        s.strip()
        for s in re.split(r"(?<=[。！？!])", raw)
        if s.strip()
    ]

    summary = ""
    for sentence in sentences:
        if len(summary) + len(sentence) <= max_len:
            summary += sentence
        else:
            break

    if summary:
        return clean_trailing_ellipsis(summary)

    clauses = [c.strip() for c in re.split(r"[，,]", raw) if c.strip()]
    clause_summary = ""
    for clause in clauses:
        candidate = f"{clause_summary}，{clause}" if clause_summary else clause
        if len(candidate) <= max_len:
            clause_summary = candidate
        else:
            break

    return clean_trailing_ellipsis(clause_summary or raw[:max_len])


def parse_cafes(soup: BeautifulSoup) -> list[dict]:
    content = soup.select_one(".entry-content") or soup
    headings = content.find_all(["h2", "h3"])

    cafes = []
    seen_names = set()

    for heading in headings:
        raw_title = heading.get_text(" ", strip=True)
        if "台北咖啡廳｜" not in raw_title:
            continue

        name = raw_title.split("台北咖啡廳｜", 1)[1].strip()
        if not name or name in seen_names:
            continue
        seen_names.add(name)

        desc_parts = []
        collected_images = []

        for sibling in heading.find_next_siblings():
            if sibling.name in ["h2", "h3"]:
                break

            imgs = sibling.find_all("img") if sibling.name != "img" else [sibling]
            for img in imgs:
                src = (
                    img.get("data-src")
                    or img.get("data-lazy-src")
                    or img.get("src")
                    or ""
                ).strip()
                if src.startswith("http") and src not in collected_images and len(collected_images) < 4:
                    collected_images.append(src)

            for p in sibling.find_all("p") if sibling.name != "p" else [sibling]:
                txt = p.get_text(" ", strip=True)
                if txt and "台北咖啡廳推薦｜30間必訪特色Coffee Shop清單一次看" not in txt:
                    desc_parts.append(txt)

        raw_full_desc = re.sub(r"\s+", " ", " ".join(desc_parts)).strip()
        full_desc = clean_trailing_ellipsis(raw_full_desc)
        short_desc = make_clean_summary(full_desc, name, max_len=110)
        combined_text = f"{name} {full_desc}"

        area = detect_area(combined_text)
        time_limit = detect_time_limit(combined_text)
        outlet = detect_outlet(combined_text)
        highlights = detect_highlights(combined_text)
        menu_highlights = detect_menu_highlights(full_desc)

        images = collected_images if collected_images else [DEFAULT_IMAGE]
        main_image = images[0]

        addr_match = re.search(r"(台北市[^\s，。；\n]{4,25})", full_desc)
        address = addr_match.group(1) if addr_match else f"台北市{area}"

        cafes.append({
            "id": len(cafes) + 1,
            "name": name,
            "area": area,
            "time_limit": time_limit,
            "outlet": outlet,
            "description": short_desc,
            "full_description": full_desc or short_desc,
            "address": address,
            "hours": "依店家公告為準",
            "image": main_image,
            "images": images,
            "highlights": highlights,
            "menu_highlights": menu_highlights,
            "moods": classify_moods(combined_text, time_limit, outlet),
        })

    return cafes


def save_json(data: list[dict], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"成功儲存 {len(data)} 筆咖啡廳資料至 {path}")


def main() -> None:
    soup = fetch_soup(URL)
    if not soup:
        return
    cafes = parse_cafes(soup)
    save_json(cafes, OUTPUT_PATH)


if __name__ == "__main__":
    main()