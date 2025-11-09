require('dotenv').config();
const line = require('@line/bot-sdk');
 
const client = new line.Client({
  channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN
});
 
async function deleteAllRichMenus() {
  try {
    // 取得所有 Rich Menu
    const richMenus = await client.getRichMenuList();
    console.log(`找到 ${richMenus.length} 個 Rich Menu`);
 
    // 刪除所有 aliases
    const aliases = ['mainmenu', 'submenu1', 'submenu2', 'submenu3', 'submenu4'];
    for (const alias of aliases) {
      try {
        await client.deleteRichMenuAlias(alias);
        console.log(`✅ 已刪除 alias: ${alias}`);
      } catch (err) {
        console.log(`⚠️  alias ${alias} 不存在`);
      }
    }
 
    // 刪除所有 Rich Menu
    for (const menu of richMenus) {
      await client.deleteRichMenu(menu.richMenuId);
      console.log(`✅ 已刪除 Rich Menu: ${menu.richMenuId}`);
    }
 
    console.log('🎉 清理完成!');
  } catch (err) {
    console.error('❌ 錯誤:', err.message);
  }
}
 
deleteAllRichMenus();
 