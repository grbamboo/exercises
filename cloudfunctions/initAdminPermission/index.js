/**
 * 功能描述：初始化管理员权限
 * 用于将现有管理员账号添加权限字段
 * 调用方式：wx.cloud.callFunction({ name: 'initAdminPermission' })
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  try {
    // 1. 为所有 admin 用户添加 adminType = 'main'
    const adminResult = await db.collection('users')
      .where({
        role: 'admin'
      })
      .get();

    for (const admin of adminResult.data) {
      if (!admin.adminType) {
        await db.collection('users').doc(admin._id).update({
          data: {
            adminType: 'main',
            permissions: {
              userManagement: true,
              questionManagement: true,
              statistics: true,
              exportData: true
            },
            createdBy: null
          }
        });
      }
    }

    // 2. 创建 invitationCodes 集合（如果不存在）
    try {
      await db.collection('invitationCodes').add({
        data: { _temp: true }
      });
      // 删除临时数据
      const temp = await db.collection('invitationCodes').where({ _temp: true }).get();
      if (temp.data.length > 0) {
        await db.collection('invitationCodes').doc(temp.data[0]._id).remove();
      }
    } catch (e) {
      // 集合可能已存在
    }

    return {
      code: 200,
      message: '管理员权限初始化完成',
      data: {
        updatedAdmins: adminResult.data.length
      }
    };

  } catch (err) {
    console.error('初始化管理员权限失败：', err);
    return {
      code: 500,
      message: '初始化失败',
      error: err.message
    };
  }
};
