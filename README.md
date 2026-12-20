# Cafe Mood ☕

**Find Your Cafe, Match Your Mood.**

Cafe Mood 是一個台北咖啡廳探索與推薦網站，希望幫助使用者依照地區和心情，找到適合自己的咖啡廳。

## 專案功能

- **咖啡廳探索**：瀏覽台北不同地區的咖啡廳。
- **地區篩選**：依照行政區尋找咖啡廳。
- **關鍵字搜尋**：搜尋咖啡廳名稱或地區。
- **心情推薦**：依照讀書工作、約會聊天、拍照打卡等需求尋找店家。
- **收藏功能**：收藏喜歡的咖啡廳，建立自己的口袋名單。
- **詳細資訊**：查看咖啡廳照片、介紹、地址及營業時間。
- **後端 API**：使用 Flask 提供咖啡廳資料及心情推薦 API。

## 使用技術

- HTML
- CSS
- JavaScript
- Python
- Flask
- JSON
- Git / GitHub

## 專案資料夾

```text
cafe-mood-main/
├── app.py
├── scraper.py
├── index.html
├── README.md
├── css/
│   └── style.css
├── js/
│   └── script.js
└── data/
    └── cafes.json
```

## API 說明

本專案使用 Flask 建立後端 API，提供前端取得咖啡廳資料及推薦結果。

| API | 功能 |
|---|---|
| `/api/cafes` | 取得全部咖啡廳資料 |
| `/api/moods?type=拍照打卡` | 依照心情取得推薦咖啡廳 |
| `/api/cafes?area=大安區` | 依照行政區篩選咖啡廳 |

## 安裝與執行方式

### 1. 安裝套件

```bash
pip install flask requests beautifulsoup4
```

### 2. 啟動 Flask 後端

```bash
python app.py
```

### 3. 開啟網站

在瀏覽器輸入：

```text
http://127.0.0.1:5000/
```

即可使用 Cafe Mood。

## 開發說明

本專案使用 JSON 儲存咖啡廳資料，並透過 Flask 建立後端 API，讓前端 JavaScript 可以取得資料及心情推薦結果。

另外使用 Python、Requests 與 BeautifulSoup 進行咖啡廳資料蒐集，持續完善網站內容。

## 專案網址

https://github.com/yingzhenwu82-svg/cafe-mood