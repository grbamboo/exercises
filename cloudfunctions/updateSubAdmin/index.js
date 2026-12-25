/**
 * 功能描述：更新子管理员权限（仅主管理员可用）
 * 调用方式：wx.cloud.callFunction({ name: 'updateSubAdmin', data: { userId, permissions } })
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { userId, permissions } = event;

  try {
    // 1. 参数校验
    if (!userId) {
      return {
        code: 400,
        message: '用户ID不能为空'
      };
    }

    if (!permissions || typeof permissions !== 'object') {
      return {
        code: 400,
        message: '权限参数无效'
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
        message: '只有主管理员可以修改子管理员权限'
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

    // 5. 更新权限
    const finalPermissions = {
      userManagement: !!permissions.userManagement,
      questionManagement: !!permissions.questionManagement,
      statistics: !!permissions.statistics,
      exportData: !!permissions.exportData
    };

    await db.collection('users').doc(userId).update({
      data: {
        permissions: finalPermissions,
        updateTime: new Date()
      }
    });

    return {
      code: 200,
      message: '权限更新成功',
      data: {
        _id: userId,
        permissions: finalPermissions
      }
    };

  } catch (err) {
    console.error('更新子管理员权限失败：', err);
    return {
      code: 500,
      message: '更新失败',
      error: err.message
    };
  }
};
