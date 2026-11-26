# 苰韻小金庫

兩個人的結婚基金記帳 PWA，加上一隻會跟著記帳長大的寵物。

- 前端：純 HTML／CSS／JS，放在 GitHub Pages（`index.html`）
- 後端：Google Apps Script + Google 試算表（`apps-script/`）
- `config.js` 填 `API_URL`、`CLIENT_ID` 後啟用 Google 登入與同步；兩個都空白是本機試用模式
- 更新程式後，把 `sw.js` 的 `VERSION` 加一，App 會出現「有新版本了」
