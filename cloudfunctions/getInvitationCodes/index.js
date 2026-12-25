/**
 * 功能描述：获取邀请码列表（仅主管理员可用）
 * 调用方式：wx.cloud.callFunction({ name: 'getInvitationCodes', data: { status: 'unused'|'used'|undefined } })
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { status } = event;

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
        message: '只有主管理员可以查看邀请码'
      };
    }

    // 3. 构建查询条件
    const query = {
      createdByOpenid: openid
    };

    if (status) {
      query.status = status;
    }

    // 4. 查询邀请码
    const result = await db.collection('invitationCodes')
      .where(query)
      .orderBy('createdAt', 'desc')
      .get();

    return {
      code: 200,
      message: '获取成功',
      data: result.data
    };

  } catch (err) {
    console.error('获取邀请码列表失败：', err);
    return {
      code: 500,
      message: '获取失败',
      error: err.message
    };
  }
};
