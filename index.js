// =======================================
// 代謝症候群管理系統 - Line Bot
// 支援自動綁定身分證 + OTP 驗證
// =======================================


const express = require("express");
const line = require("@line/bot-sdk");
const { Client } = require("pg");
const { createProxyMiddleware } = require('http-proxy-middleware'); // ← 新增
require("dotenv").config();


console.log("========================================");
console.log("🚀 Line Bot 啟動中...");
console.log("CHANNEL_SECRET:", process.env.CHANNEL_SECRET ? "✅ 已設定" : "❌ 未設定");
console.log("CHANNEL_ACCESS_TOKEN:", process.env.CHANNEL_ACCESS_TOKEN ? "✅ 已設定" : "❌ 未設定");
console.log("DB_CONNECTION:", process.env.DB_HOST ? "✅ 已設定" : "❌ 未設定");
console.log("========================================");


// LINE Bot 設定
const config = {
  channelSecret: process.env.CHANNEL_SECRET,
  channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
};


// PostgreSQL 設定
const dbConfig = {
  host: process.env.DB_HOST,
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: { rejectUnauthorized: false }
};


// 建立 LINE Client & Express App
const client = new line.Client(config);
const app = express();


// 儲存使用者狀態 (等待輸入身分證)
const userStates = new Map();


// 健康檢查端點（改到 /linebot）
app.get("/linebot", (req, res) => {
  res.send(`
    <h1>✅ Line Bot 運作中!</h1>
    <p>代謝症候群管理系統</p>
    <p>Webhook URL: <code>${req.protocol}://${req.get('host')}/webhook</code></p>
    <p>疾病個管系統: <code>${req.protocol}://${req.get('host')}/</code></p>
  `);
});


// Webhook 端點（保持不變）
app.post("/webhook", line.middleware(config), (req, res) => {
  Promise.all(req.body.events.map(handleEvent))
    .then((result) => res.json(result))
    .catch((err) => {
      console.error("❌ Webhook 處理錯誤:", err);
      res.status(500).end();
    });
});


// =======================================
// 反向代理到疾病個管系統 (Visual Studio 專案)
// 放在最後，作為 fallback，處理所有其他路徑
// =======================================
app.use('/', createProxyMiddleware({
  target: 'https://localhost:7041',
  changeOrigin: true,
  secure: false,
  // 排除 LINE Bot 的路徑
  filter: function(pathname, req) {
    return pathname !== '/webhook' && pathname !== '/linebot' && !pathname.startsWith('/webhook');
  },
  onProxyReq: (proxyReq, req, res) => {
    console.log('🔄 Proxying:', req.url, '→ https://localhost:7041' + req.url);
  },
  onProxyRes: (proxyRes, req, res) => {
    console.log('✅ Response:', proxyRes.statusCode);
  },
  onError: (err, req, res) => {
    console.error('❌ Proxy error:', err.message);
    res.status(502).send(`
      <h1>❌ 無法連接到疾病個管系統</h1>
      <p><strong>錯誤:</strong> ${err.message}</p>
      <p>請確認 Visual Studio 專案正在運行於 https://localhost:7041</p>
    `);
  }
}));


// =======================================
// 事件處理函數
// =======================================
async function handleEvent(event) {
  console.log("\n========================================");
  console.log("📩 收到新事件:", event.type);
  console.log("User ID:", event.source.userId);
  console.log("========================================");


  const userId = event.source.userId;


// =======================================
// 修改 handleEvent 函數中的「使用者加入好友」部分
// =======================================

// 1. 使用者加入好友 - 發送歡迎訊息
if (event.type === "follow") {
  console.log("✅ 新使用者加入好友:", userId);
  
  try {
    const profile = await client.getProfile(userId);
    console.log("使用者名稱:", profile.displayName);
    
    // 檢查此 User ID 是否已經綁定
    const existingUser = await checkUserIdBound(userId);
    
    if (existingUser) {
      return client.replyMessage(event.replyToken, {
        type: "text",
        text: `✅ 歡迎回來 ${profile.displayName}!\n\n您的帳號已經綁定成功。\n\n📋 綁定資訊:\n• 姓名: ${existingUser.FullName}\n• 身分證: ${maskIdNumber(existingUser.IDNumber)}\n\n您現在可以接收系統通知了!`
      });
    }
    
    // === 第一則:系統介紹 ===
    await client.replyMessage(event.replyToken, {
      type: "text",
      text: `您好,我是代謝症候群的追蹤與管理系統\n我會追蹤您每日的健康狀態!`
    });
    
    // 延遲 1 秒後發送第二則
    await sleep(1000);
    
    // === 第二則:綁定說明 ===
    await client.pushMessage(userId, {
      type: "text",
      text: `您好,為了做以後每日的追蹤,我將為您做綁定,綁定後您將能登入此系統,請幫我輸入您的身分證字號,(例: A123456789),謝謝\n*第一碼英文字母大寫,第二碼數字為1或2`
    });
    
    // 延遲 1.5 秒後發送第三則
    await sleep(1500);
    
    // === 第三則:功能介紹 ===
    await client.pushMessage(userId, {
      type: "text",
      text: `我向您大概介紹我們提供給您的功能:\n\n1. 疾病個管系統: 查看自己每次看診後的疾病個管紀錄表與目標\n\n2. 今日健康資訊: 每日於固定時間,我會向您提醒填寫今日健康資訊\n\n3. 健康分析: 有每日/每週/每月,供您選擇自己的健康分析報告\n\n4. 衛教: 提供您衛教相關的詢問以及傳送衛教小知識給您\n\n5. QA: 提供常見問題與客服來回答您的問題`
    });
    
    // 延遲 1.5 秒後發送第四則
    await sleep(1500);
    
    // === 第四則:圖片說明 ===
    await client.pushMessage(userId, {
      type: "text",
      text: `以下兩張圖為詳細的功能介紹,供您參考`
    });
    
    // 延遲 0.5 秒後發送圖片
    await sleep(500);
    
    // === 第五則和第六則:功能介紹圖片 ===
    // ⚠️ 請將以下網址替換成您實際的圖片網址
    await client.pushMessage(userId, [
      {
        type: "image",
        originalContentUrl: "https://您的圖片網址1.jpg",
        previewImageUrl: "https://您的圖片網址1.jpg"
      },
      {
        type: "image",
        originalContentUrl: "https://您的圖片網址2.jpg",
        previewImageUrl: "https://您的圖片網址2.jpg"
      }
    ]);
    
    // 設定狀態為「等待輸入身分證」
    userStates.set(userId, { state: 'WAITING_ID_NUMBER', attempts: 0 });
    
    console.log("✅ 歡迎訊息發送完成,等待使用者輸入身分證");
    
  } catch (err) {
    console.error("❌ 處理加入好友失敗:", err);
    return Promise.resolve(null);
  }
}

// =======================================
// 輔助函數:延遲執行
// =======================================
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}


  // 2. 使用者發送訊息
  if (event.type === "message" && event.message.type === "text") {
    const userMessage = event.message.text.trim();
    console.log("💬 收到訊息:", userMessage);


    // 檢查使用者狀態
    const userState = userStates.get(userId);


    // 如果正在等待輸入身分證
    if (userState && userState.state === 'WAITING_ID_NUMBER') {
      return await handleIdNumberInput(event, userId, userMessage);
    }


    // 指令: 查詢綁定狀態
    if (userMessage === "狀態" || userMessage === "綁定狀態" || userMessage === "我的資料") {
      return await handleCheckStatus(event, userId);
    }


    // 指令: 重新綁定
    if (userMessage === "重新綁定" || userMessage === "綁定" || userMessage === "更換身分證") {
      userStates.set(userId, { state: 'WAITING_ID_NUMBER', attempts: 0 });
      return client.replyMessage(event.replyToken, {
        type: "text",
        text: `🔄 重新綁定\n\n請輸入您的身分證字號\n例如: A123456789`
      });
    }


    // 指令: 查詢 User ID
    if (userMessage === "ID" || userMessage === "我的ID" || userMessage === "userid") {
      return await handleGetUserId(event, userId);
    }


    // 指令: 測試 OTP
    if (userMessage === "測試OTP" || userMessage === "測試otp") {
      return await handleTestOtp(event, userId);
    }


    // 指令: 幫助
    if (userMessage === "幫助" || userMessage === "help" || userMessage === "?" || userMessage === "指令") {
      return client.replyMessage(event.replyToken, {
        type: "text",
        text: `📚 可用指令:\n\n• 「綁定」- 重新綁定身分證\n• 「狀態」- 查詢綁定狀態\n• 「ID」- 查詢 Line User ID\n• 「測試OTP」- 測試驗證碼格式\n• 「幫助」- 顯示此訊息`
      });
    }


    // 預設回應
    return client.replyMessage(event.replyToken, {
      type: "text",
      text: `您傳送了: ${userMessage}\n\n💡 輸入「幫助」查看可用指令`
    });
  }


  return Promise.resolve(null);
}


// =======================================
// 處理身分證輸入
// =======================================
async function handleIdNumberInput(event, userId, idNumber) {
  console.log("🔍 驗證身分證字號:", idNumber);


  const userState = userStates.get(userId);
  userState.attempts += 1;


  // 驗證身分證格式
  const idPattern = /^[A-Z][12]\d{8}$/;
  if (!idPattern.test(idNumber)) {
    console.log("❌ 身分證格式錯誤");
   
    if (userState.attempts >= 3) {
      userStates.delete(userId);
      return client.replyMessage(event.replyToken, {
        type: "text",
        text: `❌ 輸入錯誤次數過多\n\n請稍後輸入「綁定」重新開始。\n\n或聯絡醫療人員協助。`
      });
    }


    return client.replyMessage(event.replyToken, {
      type: "text",
      text: `❌ 身分證格式錯誤\n\n正確格式: A123456789\n(第一碼英文大寫，第二碼為1或2，後面8碼數字)\n\n請重新輸入 (剩餘 ${3 - userState.attempts} 次機會)`
    });
  }


  // 查詢資料庫
  try {
    const user = await findUserByIdNumber(idNumber);


    if (!user) {
      console.log("❌ 找不到此身分證的使用者");
     
      if (userState.attempts >= 3) {
        userStates.delete(userId);
        return client.replyMessage(event.replyToken, {
          type: "text",
          text: `❌ 查無此身分證資料\n\n您可能尚未在系統中註冊。\n\n請聯絡醫療人員協助。`
        });
      }


      return client.replyMessage(event.replyToken, {
        type: "text",
        text: `❌ 查無此身分證資料\n\n請確認輸入正確，或聯絡醫療人員。\n\n請重新輸入 (剩餘 ${3 - userState.attempts} 次機會)`
      });
    }


    // 檢查是否已經被其他人綁定
    if (user.LineUserId && user.LineUserId !== userId) {
      console.log("⚠️ 此身分證已被其他 Line 帳號綁定");
      userStates.delete(userId);
      return client.replyMessage(event.replyToken, {
        type: "text",
        text: `⚠️ 此身分證已被其他 Line 帳號綁定\n\n如需協助，請聯絡醫療人員。`
      });
    }


    // 綁定成功!
    await bindLineUserId(user.Id, userId);
    userStates.delete(userId);


    console.log("✅ 綁定成功:", user.FullName);


    // 取得使用者 Line 資料
    const profile = await client.getProfile(userId);


    return client.replyMessage(event.replyToken, {
      type: "text",
      text: `✅ 綁定成功!\n\n🎉 歡迎 ${user.FullName}\n\n您的 Line 帳號已成功綁定到系統。\n\n📋 綁定資訊:\n• Line 名稱: ${profile.displayName}\n• 系統姓名: ${user.FullName}\n• 角色: ${user.Role === 'Admin' ? '管理者' : '個案'}\n\n✨ 您現在可以接收系統通知了!\n\n💡 輸入「幫助」查看可用指令`
    });


  } catch (err) {
    console.error("❌ 綁定過程發生錯誤:", err);
    userStates.delete(userId);
   
    return client.replyMessage(event.replyToken, {
      type: "text",
      text: `❌ 系統錯誤\n\n綁定過程發生問題，請稍後再試。\n\n如持續發生，請聯絡醫療人員。`
    });
  }
}


// =======================================
// 處理查詢綁定狀態
// =======================================
async function handleCheckStatus(event, userId) {
  try {
    const user = await getUserByLineId(userId);
   
    if (!user) {
      return client.replyMessage(event.replyToken, {
        type: "text",
        text: `❌ 您尚未綁定帳號\n\n請輸入「綁定」開始綁定流程。`
      });
    }


    const profile = await client.getProfile(userId);


    return client.replyMessage(event.replyToken, {
      type: "text",
      text: `✅ 綁定狀態\n\n• Line 名稱: ${profile.displayName}\n• 系統姓名: ${user.FullName}\n• 身分證: ${maskIdNumber(user.IDNumber)}\n• 角色: ${user.Role === 'Admin' ? '管理者' : '個案'}\n• 綁定時間: ${user.CreatedDate ? new Date(user.CreatedDate).toLocaleDateString('zh-TW') : '未知'}\n\n✅ 帳號已綁定，可正常接收通知。`
    });
  } catch (err) {
    console.error("❌ 查詢狀態失敗:", err);
    return client.replyMessage(event.replyToken, {
      type: "text",
      text: `❌ 查詢失敗\n\n請稍後再試。`
    });
  }
}


// =======================================
// 處理查詢 User ID
// =======================================
async function handleGetUserId(event, userId) {
  try {
    const profile = await client.getProfile(userId);
    const user = await getUserByLineId(userId);


    let bindStatus = user ? `✅ 已綁定 (${user.FullName})` : '❌ 尚未綁定';


    return client.replyMessage(event.replyToken, {
      type: "text",
      text: `📋 您的 Line User ID:\n\n${userId}\n\n👤 Line 名稱: ${profile.displayName}\n\n綁定狀態: ${bindStatus}`
    });
  } catch (err) {
    console.error("❌ 取得 User ID 失敗:", err);
    return client.replyMessage(event.replyToken, {
      type: "text",
      text: `📋 您的 Line User ID:\n\n${userId}`
    });
  }
}


// =======================================
// 處理測試 OTP
// =======================================
async function handleTestOtp(event, userId) {
  const testOtp = Math.floor(100000 + Math.random() * 900000).toString();
  console.log("🧪 發送測試 OTP:", testOtp);


  return client.replyMessage(event.replyToken, {
    type: "text",
    text: `【代謝症候群管理系統】\n\n您的驗證碼是:\n\n${testOtp}\n\n驗證碼有效期限 5 分鐘。\n請勿將此驗證碼告知他人。\n\n⚠️ 這是測試驗證碼`
  });
}


// =======================================
// 資料庫查詢函數
// =======================================


// 查詢此 Line User ID 是否已綁定
async function checkUserIdBound(lineUserId) {
  const db = new Client(dbConfig);
 
  try {
    await db.connect();
   
    const query = `
      SELECT "Id", "Username", "FullName", "IDNumber", "Role"
      FROM "Users"
      WHERE "LineUserId" = $1 AND "IsActive" = true
      LIMIT 1
    `;
   
    const result = await db.query(query, [lineUserId]);
   
    if (result.rows.length > 0) {
      return result.rows[0];
    }
   
    return null;
  } catch (err) {
    console.error("❌ 查詢綁定狀態失敗:", err);
    return null;
  } finally {
    await db.end();
  }
}


// 根據身分證查詢使用者
async function findUserByIdNumber(idNumber) {
  const db = new Client(dbConfig);
 
  try {
    await db.connect();
   
    const query = `
      SELECT "Id", "Username", "FullName", "IDNumber", "Role", "LineUserId", "CreatedDate"
      FROM "Users"
      WHERE "IDNumber" = $1 AND "IsActive" = true
      LIMIT 1
    `;
   
    const result = await db.query(query, [idNumber]);
   
    if (result.rows.length > 0) {
      return result.rows[0];
    }
   
    return null;
  } catch (err) {
    console.error("❌ 查詢使用者失敗:", err);
    throw err;
  } finally {
    await db.end();
  }
}


// 根據 Line User ID 查詢使用者
async function getUserByLineId(lineUserId) {
  const db = new Client(dbConfig);
 
  try {
    await db.connect();
   
    const query = `
      SELECT "Id", "Username", "FullName", "IDNumber", "Role", "CreatedDate"
      FROM "Users"
      WHERE "LineUserId" = $1 AND "IsActive" = true
      LIMIT 1
    `;
   
    const result = await db.query(query, [lineUserId]);
   
    if (result.rows.length > 0) {
      return result.rows[0];
    }
   
    return null;
  } catch (err) {
    console.error("❌ 查詢使用者失敗:", err);
    return null;
  } finally {
    await db.end();
  }
}


// 綁定 Line User ID 到使用者
async function bindLineUserId(userId, lineUserId) {
  const db = new Client(dbConfig);
 
  try {
    await db.connect();
   
    const query = `
      UPDATE "Users"
      SET "LineUserId" = $1
      WHERE "Id" = $2
    `;
   
    await db.query(query, [lineUserId, userId]);
   
    console.log(`✅ 綁定成功: User ID ${userId} <-> Line ${lineUserId}`);
  } catch (err) {
    console.error("❌ 綁定失敗:", err);
    throw err;
  } finally {
    await db.end();
  }
}


// 遮蔽身分證部分字元 (A123***789)
function maskIdNumber(idNumber) {
  if (!idNumber || idNumber.length < 10) return '***';
  return idNumber.substring(0, 4) + '***' + idNumber.substring(7);
}


// =======================================
// 啟動伺服器
// =======================================
const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log("\n========================================");
  console.log("✅ LINE Bot 伺服器啟動成功!");
  console.log(`🌐 Port: ${port}`);
  console.log(`📡 Webhook: http://localhost:${port}/webhook`);
  console.log(`🏥 疾病個管系統: http://localhost:${port}/disease`);
  console.log("========================================\n");
});


// 錯誤處理
process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection:', reason);
});

