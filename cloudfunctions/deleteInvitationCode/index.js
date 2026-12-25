/**
 * 功能描述：删除未使用的邀请码（仅主管理员可用）
 * 调用方式：wx.cloud.callFunction({ name: 'deleteInvitationCode', data: { codeId } })
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { codeId } = event;

  try {
    // 1. 参数校验
    if (!codeId) {
      return {
        code: 400,
        message: '邀请码ID不能为空'
      };
    }

    // 2. 验证是否为管理员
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

    // 3. 必须是主管理员
    if (user.adminType !== 'main') {
      return {
        code: 403,
        message: '只有主管理员可以删除邀请码'
      };
    }

    // 4. 查询邀请码
    const codeResult = await db.collection('invitationCodes')
      .where({
        _id: codeId,
        createdByOpenid: openid
      })
      .get();

    if (codeResult.data.length === 0) {
      return {
        code: 404,
        message: '邀请码不存在'
      };
    }

    const invitationCode = codeResult.data[0];

    // 5. 只能删除未使用的邀请码
    if (invitationCode.status === 'used') {
      return {
        code: 400,
        message: '已使用的邀请码无法删除'
      };
    }

    // 6. 删除邀请码
    await db.collection('invitationCodes').doc(codeId).remove();

    return {
      code: 200,
      message: '删除成功'
    };

  } catch (err) {
    console.error('删除邀请码失败：', err);
    return {
      code: 500,
      message: '删除失败',
      error: err.message
    };
  }
};
