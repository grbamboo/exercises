/**
 * 功能描述：将普通用户提升为子管理员（仅主管理员可用）
 * 调用方式：wx.cloud.callFunction({ name: 'upgradeToSubAdmin', data: { userId } })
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

    const currentUser = userResult.data[0];

    // 3. 必须是主管理员
    if (currentUser.adminType !== 'main') {
      return {
        code: 403,
        message: '只有主管理员可以提升用户为子管理员'
      };
    }

    // 4. 查询目标用户（必须是普通用户）
    const targetResult = await db.collection('users')
      .where({
        _id: userId,
        role: 'user'
      })
      .get();

    if (targetResult.data.length === 0) {
      return {
        code: 404,
        message: '用户不存在或不是普通用户'
      };
    }

    const targetUser = targetResult.data[0];

    // 5. 检查目标用户是否已经是管理员
    if (targetUser.role === 'admin') {
      return {
        code: 400,
        message: '该用户已经是管理员'
      };
    }

    // 6. 获取传入的权限设置（默认为全部 false）
    const permissions = event.permissions || {
      userManagement: false,
      questionManagement: false,
      statistics: false,
      exportData: false
    };

    // 确保至少选中了一项权限
    const hasAnyPermission = Object.values(permissions).some(v => v === true);
    if (!hasAnyPermission) {
      return {
        code: 400,
        message: '请至少选择一项权限'
      };
    }

    const now = new Date();

    await db.collection('users').doc(userId).update({
      data: {
        role: 'admin',
        adminType: 'sub',
        permissions: permissions,
        createdBy: openid,
        updateTime: now
      }
    });

    return {
      code: 200,
      message: '已将用户提升为子管理员',
      data: {
        _id: userId,
        username: targetUser.username,
        permissions: permissions
      }
    };

  } catch (err) {
    console.error('提升用户为子管理员失败：', err);
    return {
      code: 500,
      message: '操作失败',
      error: err.message
    };
  }
};
