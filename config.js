// 後端設定：部署 Apps Script 後，把「網頁應用程式網址」貼到 API_URL；Google 登入用的用戶端 ID 貼到 CLIENT_ID。
// 兩個都空白時是「本機試用模式」：資料只存在這支手機，不會同步。
window.HY_CONFIG = {
  API_URL: '',
  CLIENT_ID: '',
  VERSION: '1.0.0'
};
