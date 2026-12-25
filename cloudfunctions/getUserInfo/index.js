/**
 * 功能描述：根据openid或userId获取用户信息
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { openid, userId } = event;

  try {
    let user;

    // 优先使用 userId 精确查找
    if (userId) {
      const userDoc = await db.collection('users').doc(userId).get();
      if (userDoc.data) {
        user = userDoc.data;
      }
    }

    // 如果没有用 userId 找到，使用 openid 查找
    if (!user && openid) {
      const userResult = await db.collection('users')
        .where({
          openid: openid
        })
        .get();

      if (userResult.data.length > 0) {
        user = userResult.data[0];
      }
    }

    // 如果都没有，使用云函数上下文的 openid
    if (!user && wxContext.OPENID) {
      const userResult = await db.collection('users')
        .where({
          openid: wxContext.OPENID
        })
        .get();

      if (userResult.data.length > 0) {
        user = userResult.data[0];
      }
    }

    if (!user) {
      return {
        code: 404,
        message: '用户不存在'
      };
    }

    // 返回用户信息（不包含密码）
    const { password: _, ...userInfo } = user;

    return {
      code: 200,
      message: '获取成功',
      data: userInfo
    };

  } catch (err) {
    console.error('获取用户信息失败：', err);
    return {
      code: 500,
      message: '获取用户信息失败',
      error: err.message
    };
  }
};
