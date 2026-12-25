/**
 * 功能描述：删除子管理员（仅主管理员可用）
 * 调用方式：wx.cloud.callFunction({ name: 'deleteSubAdmin', data: { userId } })
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { userId } = event;

  try {
    // 1. 参数校验
    if (!userId) {
      return {
        code: 400,
        message: '用户ID不能为空'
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
        message: '只有主管理员可以删除子管理员'
      };
    }

    // 4. 查询目标用户（主管理员可以管理所有子管理员）
    const targetResult = await db.collection('users')
      .where({
        _id: userId,
        role: 'admin',
        adminType: 'sub'
      })
      .get();

    if (targetResult.data.length === 0) {
      return {
        code: 404,
        message: '子管理员不存在'
      };
    }

    // 5. 删除子管理员（将其改为普通用户）
    await db.collection('users').doc(userId).update({
      data: {
        role: 'user',
        adminType: null,
        permissions: null,
        createdBy: null,
        updateTime: new Date()
      }
    });

    return {
      code: 200,
      message: '删除成功'
    };

  } catch (err) {
    console.error('删除子管理员失败：', err);
    return {
      code: 500,
      message: '删除失败',
      error: err.message
    };
  }
};
