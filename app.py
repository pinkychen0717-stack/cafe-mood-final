
from flask import Flask, jsonify, request, send_from_directory
import json
import sqlite3
import os
from pathlib import Path
from datetime import datetime

from dotenv import load_dotenv
from google import genai

app = Flask(__name__)

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "data" / "cafes.json"
DB_PATH = BASE_DIR / "reviews.db"

load_dotenv(BASE_DIR / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

client = (
    genai.Client(api_key=GEMINI_API_KEY)
    if GEMINI_API_KEY else None
)


# ==============================
# 資料庫初始化
# ==============================

def init_db():
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS reviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                cafe_id INTEGER NOT NULL,
                author TEXT NOT NULL,
                text TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)
        conn.commit()


# 啟動網站時，先確認留言資料表存在
# Render 使用 Gunicorn 啟動時也會執行這段
init_db()


# ==============================
# 網站首頁與靜態檔案
# ==============================

@app.route("/")
def home():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/css/<path:filename>")
def css_files(filename):
    return send_from_directory(BASE_DIR / "css", filename)


@app.route("/js/<path:filename>")
def js_files(filename):
    return send_from_directory(BASE_DIR / "js", filename)


@app.route("/data/<path:filename>")
def data_files(filename):
    return send_from_directory(BASE_DIR / "data", filename)


# ==============================
# 咖啡廳資料
# ==============================

def load_cafes():
    with DATA_PATH.open("r", encoding="utf-8") as file:
        return json.load(file)


@app.route("/api/cafes", methods=["GET"])
def get_cafes():
    cafes = load_cafes()

    area = request.args.get("area", "")
    keyword = request.args.get("keyword", "").lower()

    if area:
        cafes = [
            cafe for cafe in cafes
            if cafe["area"] == area
        ]

    if keyword:
        cafes = [
            cafe for cafe in cafes
            if keyword in cafe["name"].lower()
            or keyword in cafe["description"].lower()
        ]

    return jsonify(cafes)


@app.route("/api/moods", methods=["GET"])
def get_moods():
    cafes = load_cafes()
    mood = request.args.get("type", "")

    results = [
        cafe for cafe in cafes
        if mood in cafe.get("moods", [])
    ]

    return jsonify(results)


# ==============================
# AI 咖啡人格與推薦
# ==============================

@app.route("/api/ai-recommend", methods=["POST"])
def ai_recommend():

    if client is None:
        return jsonify({
            "error": "尚未設定 Gemini API Key，請檢查環境變數。"
        }), 500

    data = request.get_json(silent=True) or {}
    message = str(data.get("message", "")).strip()

    if not message:
        return jsonify({
            "error": "請提供測驗結果。"
        }), 400

    if len(message) > 6000:
        return jsonify({
            "error": "測驗內容過長，請重新進行測驗。"
        }), 400

    try:
        cafes = load_cafes()

        cafe_info = []

        for cafe in cafes:
            cafe_info.append({
                "name": cafe.get("name"),
                "area": cafe.get("area"),
                "description": str(
                    cafe.get("description", "")
                )[:120],
                "moods": cafe.get("moods", []),
                "time_limit": cafe.get("time_limit"),
                "outlet": cafe.get("outlet"),
                "highlights": cafe.get("highlights", [])[:3],
                "menu_highlights": cafe.get("menu_highlights", [])[:2]
            })

        prompt = f"""
你是 Cafe Mood 的咖啡人格分析師與台北咖啡廳推薦助手。

【使用者測驗結果】
{message}

【Cafe Mood 咖啡廳資料】
{json.dumps(cafe_info, ensure_ascii=False)}

請根據使用者的測驗結果，使用繁體中文回答以下兩個部分：

一、我的咖啡人格

1. 說明使用者的咖啡人格及代表意義。
2. 分析使用者的個性、生活態度與喜好。
3. 結合測驗答案，提供有趣且個人化的描述。
4. 說明這種人格在日常生活中的樣子。

二、我的專屬咖啡廳

1. 從提供的咖啡廳資料中挑選最多 3 間店家。
2. 說明店名、所在區域及推薦原因。
3. 推薦理由必須根據提供的資料。
4. 不可以編造店家名稱、地址、營業時間或其他資訊。
5. 如果資料沒有提供某項資訊，請明確說明。
6. 根據使用者的咖啡人格與喜好，挑選最適合的店家。

【回答風格】

- 使用自然、親切的繁體中文。
- 使用清楚的標題與分段。
- 適度使用 emoji。
- 兩個部分都必須回答。
- 內容精簡但具體，不要只有空泛的形容詞。
- 不要重複使用者的測驗題目。
- 不需要規劃午後行程或其他活動。
"""

        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt
        )

        reply = response.text

        if not reply:
            return jsonify({
                "error": "AI 暫時沒有產生回答，請再試一次。"
            }), 502

        return jsonify({
            "reply": reply
        })

    except Exception:
        app.logger.exception("Gemini AI recommendation failed")

        return jsonify({
            "error": "AI 推薦服務目前發生問題，請稍後再試。"
        }), 500


# ==============================
# 訪客留言：讀取
# ==============================

@app.route("/api/reviews/<int:cafe_id>", methods=["GET"])
def get_reviews(cafe_id):

    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row

        rows = conn.execute("""
            SELECT id, author, text, created_at
            FROM reviews
            WHERE cafe_id = ?
            ORDER BY id DESC
        """, (cafe_id,)).fetchall()

    reviews = [
        {
            "id": row["id"],
            "author": row["author"],
            "text": row["text"],
            "createdAt": row["created_at"]
        }
        for row in rows
    ]

    return jsonify(reviews)


# ==============================
# 訪客留言：新增
# ==============================

@app.route("/api/reviews/<int:cafe_id>", methods=["POST"])
def add_review(cafe_id):

    data = request.get_json(silent=True) or {}

    author = str(data.get("author", "咖啡控")).strip()
    text = str(data.get("text", "")).strip()

    if not text:
        return jsonify({
            "error": "留言內容不能空白"
        }), 400

    if len(author) > 30 or len(text) > 500:
        return jsonify({
            "error": "留言或名稱超過字數限制"
        }), 400

    now = datetime.now().strftime("%Y/%m/%d %H:%M")

    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.execute("""
            INSERT INTO reviews (cafe_id, author, text, created_at)
            VALUES (?, ?, ?, ?)
        """, (cafe_id, author or "咖啡控", text, now))

        review_id = cursor.lastrowid
        conn.commit()

    return jsonify({
        "id": review_id,
        "author": author or "咖啡控",
        "text": text,
        "createdAt": now
    }), 201


# ==============================
# 訪客留言：刪除
# ==============================

@app.route(
    "/api/reviews/<int:cafe_id>/<int:review_id>",
    methods=["DELETE"]
)
def delete_review(cafe_id, review_id):

    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.execute("""
            DELETE FROM reviews
            WHERE id = ? AND cafe_id = ?
        """, (review_id, cafe_id))

        conn.commit()

    if cursor.rowcount == 0:
        return jsonify({
            "error": "找不到這則留言"
        }), 404

    return jsonify({
        "message": "留言已刪除"
    })


# ==============================
# 本機執行
# ==============================

if __name__ == "__main__":
    app.run(debug=True)