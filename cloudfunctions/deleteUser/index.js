/**
 * 功能描述：管理员删除用户
 * 调用方式：wx.cloud.callFunction({ name: 'deleteUser', data: { userId } })
 * 上传步骤：
 *   1. 在微信开发者工具中，右键点击cloudfunctions文件夹，选择"新建Node.js云函数"，命名为deleteUser
 *   2. 将本代码复制到index.js中
 *   3. 右键deleteUser文件夹，选择"上传并部署：云端安装依赖"
 * 编程语言：JavaScript (Node.js)
 * 数据库：微信云开发数据库（集合名：users）
 * 注意事项：需要管理员权限；不能删除自己；谨慎操作
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { userId } = event;

  try {
    // 验证管理员权限
    const adminResult = await db.collection('users')
      .where({
        openid: wxContext.OPENID,
        role: 'admin'
      })
      .get();

    if (adminResult.data.length === 0) {
      return {
        code: 403,
        message: '无权限操作，需要管理员权限'
      };
    }

    const adminId = adminResult.data[0]._id;

    // 参数校验
    if (!userId) {
      return {
        code: 400,
        message: '用户ID不能为空'
      };
    }

    // 不能删除自己
    if (userId === adminId) {
      return {
        code: 400,
        message: '不能删除自己'
      };
    }

    // 检查用户是否存在
    const userResult = await db.collection('users')
      .doc(userId)
      .get();

    if (!userResult.data) {
      return {
        code: 404,
        message: '用户不存在'
      };
    }

    const userData = userResult.data;
    const username = userData.username;
    const userOpenid = userData.openid;

    let deletedCount = 0;

    // 删除该用户在 registrationApplications 中的申请记录（按用户名删除）
    try {
      const appResult = await db.collection('registrationApplications')
        .where({
          username: username
        })
        .remove();
      deletedCount = appResult.deleted || 0;
    } catch (e) {
      console.log('删除申请记录时出错（可能集合不存在）:', e.message);
    }

    // 删除用户
    await db.collection('users')
      .doc(userId)
      .remove();

    return {
      code: 200,
      message: '用户删除成功',
      data: {
        userId: userId,
        username: username,
        deletedApplications: deletedCount
      }
    };

  } catch (err) {
    console.error('删除用户失败：', err);
    return {
      code: 500,
      message: '删除用户失败，服务器错误',
      error: err.message
    };
  }
};
