/**
 * 功能描述：微信登录，获取用户openid和审核状态
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  try {
    // 查询用户的审核状态
    const userResult = await db.collection('users')
      .where({
        openid: openid
      })
      .get();

    if (userResult.data.length > 0) {
      const user = userResult.data[0];
      return {
        openid: openid,
        appid: wxContext.APPID,
        unionid: wxContext.UNIONID,
        status: user.status || 'pending',
        hasUser: true
      };
    }

    return {
      openid: openid,
      appid: wxContext.APPID,
      unionid: wxContext.UNIONID,
      status: 'not_registered',
      hasUser: false
    };

  } catch (err) {
    console.error('查询用户状态失败：', err);
    return {
      openid: openid,
      appid: wxContext.APPID,
      unionid: wxContext.UNIONID,
      status: 'error',
      hasUser: false
    };
  }
};
