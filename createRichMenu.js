require('dotenv').config();
const line = require('@line/bot-sdk');
const fs = require('fs');
 
const client = new line.Client({
  channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN
});
 
// 主選單
const mainMenu = {
  size: { width: 2500, height: 1686 },
  selected: true,
  name: "主選單",
  chatBarText: "主選單",
  areas: [
    { bounds: { x: 0, y: 0, width: 833, height: 843 }, action: { type: "richmenuswitch", richMenuAliasId: "submenu1", data: "goToSubmenu1" } },
    { bounds: { x: 834, y: 0, width: 833, height: 843 }, action: { type: "richmenuswitch", richMenuAliasId: "submenu2", data: "goToSubmenu2" } },
    { bounds: { x: 1667, y: 0, width: 833, height: 843 }, action: { type: "message", text: "功能3" } },
    { bounds: { x: 0, y: 844, width: 833, height: 842 }, action: { type: "richmenuswitch", richMenuAliasId: "submenu3", data: "goToSubmenu3" } },
    { bounds: { x: 834, y: 844, width: 833, height: 842 }, action: { type: "message", text: "功能5" } },
    { bounds: { x: 1667, y: 844, width: 833, height: 842 }, action: { type: "richmenuswitch", richMenuAliasId: "submenu4", data: "goToSubmenu4" } }
  ]
};
 
// 子選單 1：上方 333px 回主選單，下方分成 2 列
const submenu1 = {
  size: { width: 2500, height: 1686 },
  selected: false,
  name: "submenu1",
  chatBarText: "submenu1",
  areas: [
    // 回主選單按鈕（最上方 333px）
    { bounds: { x: 0, y: 0, width: 2500, height: 333 }, action: { type: "richmenuswitch", richMenuAliasId: "mainmenu", data: "backToMain" } },
    // 下方第一列
    { bounds: { x: 0, y: 333, width: 2500, height: 676 }, action: { type: "message", text: "submenu1 - 子功能1" } },
    // 下方第二列
    { bounds: { x: 0, y: 1009, width: 2500, height: 677 }, action: { type: "message", text: "submenu1 - 子功能2" } }
  ],
  imageFile: "./submenu1.png"
};
 
// 子選單 2：上方 333px 回主選單，下方分成 3 列 × 2 行（共 6 塊）
const submenu2 = {
  size: { width: 2500, height: 1686 },
  selected: false,
  name: "submenu2",
  chatBarText: "submenu2",
  areas: [
    // 回主選單按鈕（最上方 333px）
    { bounds: { x: 0, y: 0, width: 2500, height: 333 }, action: { type: "richmenuswitch", richMenuAliasId: "mainmenu", data: "backToMain" } },
    // 第一列（左右兩塊）
    { bounds: { x: 0, y: 333, width: 1250, height: 451 }, action: { type: "message", text: "submenu2 - 子功能1" } },
    { bounds: { x: 1250, y: 333, width: 1250, height: 451 }, action: { type: "message", text: "submenu2 - 子功能2" } },
    // 第二列（左右兩塊）
    { bounds: { x: 0, y: 784, width: 1250, height: 451 }, action: { type: "message", text: "submenu2 - 子功能3" } },
    { bounds: { x: 1250, y: 784, width: 1250, height: 451 }, action: { type: "message", text: "submenu2 - 子功能4" } },
    // 第三列（左右兩塊）
    { bounds: { x: 0, y: 1235, width: 1250, height: 451 }, action: { type: "message", text: "submenu2 - 子功能5" } },
    { bounds: { x: 1250, y: 1235, width: 1250, height: 451 }, action: { type: "message", text: "submenu2 - 子功能6" } }
  ],
  imageFile: "./submenu2.png"
};
 
// 子選單 3：上方 333px 回主選單，下方分成 3 列
const submenu3 = {
  size: { width: 2500, height: 1686 },
  selected: false,
  name: "submenu3",
  chatBarText: "submenu3",
  areas: [
    // 回主選單按鈕（最上方 333px）
    { bounds: { x: 0, y: 0, width: 2500, height: 333 }, action: { type: "richmenuswitch", richMenuAliasId: "mainmenu", data: "backToMain" } },
    // 第一列
    { bounds: { x: 0, y: 333, width: 2500, height: 451 }, action: { type: "message", text: "submenu3 - 子功能1" } },
    // 第二列
    { bounds: { x: 0, y: 784, width: 2500, height: 451 }, action: { type: "message", text: "submenu3 - 子功能2" } },
    // 第三列
    { bounds: { x: 0, y: 1235, width: 2500, height: 451 }, action: { type: "message", text: "submenu3 - 子功能3" } }
  ],
  imageFile: "./submenu3.png"
};
 
// 子選單 4：上方 333px 回主選單，下方分成 2 列
const submenu4 = {
  size: { width: 2500, height: 1686 },
  selected: false,
  name: "submenu4",
  chatBarText: "submenu4",
  areas: [
    // 回主選單按鈕（最上方 333px）
    { bounds: { x: 0, y: 0, width: 2500, height: 333 }, action: { type: "richmenuswitch", richMenuAliasId: "mainmenu", data: "backToMain" } },
    // 下方第一列
    { bounds: { x: 0, y: 333, width: 2500, height: 676 }, action: { type: "message", text: "submenu4 - 子功能1" } },
    // 下方第二列
    { bounds: { x: 0, y: 1009, width: 2500, height: 677 }, action: { type: "message", text: "submenu4 - 子功能2" } }
  ],
  imageFile: "./submenu4.png"
};
 
const subMenus = [submenu1, submenu2, submenu3, submenu4];
 
// 建立 Rich Menu
async function createRichMenus() {
  try {
    // 建立主選單
    const mainMenuId = await client.createRichMenu(mainMenu);
    console.log("✅ 主選單建立完成 ID:", mainMenuId);
 
    // 上傳圖片
    await client.setRichMenuImage(mainMenuId, fs.createReadStream('./mainmenu.png'), 'image/png');
 
    // 設別名 & 設預設
    await client.createRichMenuAlias(mainMenuId, 'mainmenu');
    await client.setDefaultRichMenu(mainMenuId);
    console.log("🚀 主選單已設為預設");
 
    // 建立子選單
    for (const menu of subMenus) {
      const subMenuId = await client.createRichMenu(menu);
      console.log(`✅ ${menu.name} 建立完成 ID:`, subMenuId);
 
      await client.setRichMenuImage(subMenuId, fs.createReadStream(menu.imageFile), 'image/png');
      await client.createRichMenuAlias(subMenuId, menu.name);
    }
 
    console.log("🎉 所有子選單建立完成");
  } catch (err) {
    console.error(err);
  }
}
 
createRichMenus();
 