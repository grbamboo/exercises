/**
 * 功能描述：管理员更新用户角色或重置密码
 * 调用方式：wx.cloud.callFunction({ name: 'updateUserRole', data: { userId, role, newPassword } })
 * 上传步骤：
 *   1. 在微信开发者工具中，右键点击cloudfunctions文件夹，选择"新建Node.js云函数"，命名为updateUserRole
 *   2. 将本代码复制到index.js中
 *   3. 右键updateUserRole文件夹，选择"上传并部署：云端安装依赖"
 * 编程语言：JavaScript (Node.js)
 * 数据库：微信云开发数据库（集合名：users）
 * 注意事项：需要管理员权限；不能修改自己的角色；重置密码功能谨慎使用
 */

const cloud = require('wx-server-sdk');
const bcrypt = require('bcryptjs');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { userId, role = null, newPassword = null } = event;

  try {
    // 1. 获取当前登录用户信息（用于权限验证）
    const currentUserResult = await db.collection('users')
      .where({
        openid: openid
      })
      .get();

    if (currentUserResult.data.length === 0) {
      return {
        code: 401,
        message: '未登录'
      };
    }

    const currentUser = currentUserResult.data[0];

    // 验证管理员权限
    if (currentUser.role !== 'admin') {
      return {
        code: 403,
        message: '无权限操作，需要管理员权限'
      };
    }

    const adminId = currentUser._id;
    const isCurrentMainAdmin = currentUser.adminType === 'main';
    const isCurrentSubAdmin = currentUser.adminType === 'sub';

    // 参数校验
    if (!userId) {
      return {
        code: 400,
        message: '用户ID不能为空'
      };
    }

    if (!role && !newPassword) {
      return {
        code: 400,
        message: '请提供要更新的角色或新密码'
      };
    }

    // 不能修改自己的角色
    if (role && userId === adminId) {
      return {
        code: 400,
        message: '不能修改自己的角色'
      };
    }

    // 检查目标用户是否存在
    const userResult = await db.collection('users')
      .doc(userId)
      .get();

    if (!userResult.data) {
      return {
        code: 404,
        message: '用户不存在'
      };
    }

    const targetUser = userResult.data;
    const isTargetAdmin = targetUser.role === 'admin';

    // 2. 权限验证：子管理员不能修改任何其他管理员的信息
    if (isCurrentSubAdmin && isTargetAdmin) {
      return {
        code: 403,
        message: '您无权修改其他管理员的信息'
      };
    }

    const updateData = {
      updateTime: new Date()
    };

    // 更新角色
    if (role) {
      // 子管理员不能将用户提升为管理员
      if (isCurrentSubAdmin && role === 'admin') {
        return {
          code: 403,
          message: '您无权将用户提升为管理员'
        };
      }
      if (!['user', 'admin'].includes(role)) {
        return {
          code: 400,
          message: '角色只能是user或admin'
        };
      }
      updateData.role = role;
    }

    // 重置密码
    if (newPassword) {
      if (newPassword.length < 6) {
        return {
          code: 400,
          message: '新密码长度不能少于6个字符'
        };
      }

      const salt = await bcrypt.genSalt(10);
      updateData.password = await bcrypt.hash(newPassword, salt);
    }

    // 更新用户信息
    await db.collection('users')
      .doc(userId)
      .update({
        data: updateData
      });

    return {
      code: 200,
      message: '更新成功',
      data: {
        userId: userId,
        username: userResult.data.username,
        updatedFields: Object.keys(updateData).filter(k => k !== 'updateTime')
      }
    };

  } catch (err) {
    console.error('更新用户失败：', err);
    return {
      code: 500,
      message: '更新用户失败，服务器错误',
      error: err.message
    };
  }
};
