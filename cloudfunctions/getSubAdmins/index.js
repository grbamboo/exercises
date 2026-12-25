/**
 * 功能描述：获取子管理员列表（仅主管理员可用）
 * 调用方式：wx.cloud.callFunction({ name: 'getSubAdmins' })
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
    // 1. 验证是否为管理员
    const userResult = await db.collection('users')
      .where({
        openid: openid,
        role: 'admin'
      })
      .get();

    if (userResult.data.length === 0) {
      return {
        code: 403,
        message: '无权限'
      };
    }

    const user = userResult.data[0];

    // 2. 必须是主管理员
    if (user.adminType !== 'main') {
      return {
        code: 403,
        message: '只有主管理员可以查看子管理员'
      };
    }

    // 3. 查询所有子管理员列表（主管理员可以管理所有子管理员）
    const result = await db.collection('users')
      .where({
        role: 'admin',
        adminType: 'sub'
      })
      .orderBy('createTime', 'desc')
      .get();

    return {
      code: 200,
      message: '获取成功',
      data: result.data
    };

  } catch (err) {
    console.error('获取子管理员列表失败：', err);
    return {
      code: 500,
      message: '获取失败',
      error: err.message
    };
  }
};
