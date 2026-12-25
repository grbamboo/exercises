/**
 * 功能描述：更新用户信息（用户名、密码）
 * 调用方式：wx.cloud.callFunction({ name: 'updateUserInfo', data: { userId, type, username?, oldPassword?, newPassword?, nickname?, avatarUrl? } })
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
  const { userId, type, username, oldPassword, newPassword, nickname, avatarUrl } = event;

  // 优先使用传入的 userId，否则使用 openid
  const userIdentifier = userId || openid;

  if (!userIdentifier) {
    return {
      code: 401,
      message: '未登录'
    };
  }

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

    let targetUser;
    
    // 2. 获取目标用户信息
    if (userId) {
      const userDoc = await db.collection('users').doc(userId).get();
      if (!userDoc.data) {
        return {
          code: 404,
          message: '用户不存在'
        };
      }
      targetUser = userDoc.data;
    } else {
      // 使用 openid 查找（修改自己）
      targetUser = currentUser;
    }

    // 3. 权限验证：子管理员不能修改主管理员的信息
    if (userId && userId !== currentUser._id) {
      // 修改他人信息时，需要权限
      const isCurrentMainAdmin = currentUser.adminType === 'main';
      const isCurrentSubAdmin = currentUser.adminType === 'sub';
      
      // 子管理员（无论是否设置过 adminType）不能修改其他管理员
      if (isCurrentSubAdmin && targetUser.role === 'admin') {
        return {
          code: 403,
          message: '您无权修改其他管理员的信息'
        };
      }
      
      // 如果当前用户不是主管理员，且目标是管理员，也拒绝
      if (!isCurrentMainAdmin && targetUser.role === 'admin') {
        return {
          code: 403,
          message: '您无权修改管理员的信息'
        };
      }
    }

    const updateData = {};

    // 修改用户名
    if (type === 'username' && username) {
      // 检查用户名是否已被使用（排除自己）
      const existResult = await db.collection('users')
        .where({
          username: username
        })
        .get();

      // 如果有其他用户使用了这个用户名
      const existingUser = existResult.data.find(u => u._id !== targetUser._id);
      if (existingUser) {
        return {
          code: 400,
          message: '用户名已被其他用户使用'
        };
      }

      updateData.username = username;
      updateData.usernameSet = true;
    }

    // 修改密码 - 需要验证原密码
    if (type === 'password') {
      // 验证原密码（必须有）
      if (!oldPassword) {
        return {
          code: 400,
          message: '请输入原密码'
        };
      }
      
      if (!newPassword || newPassword.length < 6) {
        return {
          code: 400,
          message: '新密码长度不能少于6个字符'
        };
      }

      // 验证旧密码
      const isMatch = await bcrypt.compare(oldPassword, targetUser.password);
      if (!isMatch) {
        return {
          code: 401,
          message: '原密码错误'
        };
      }

      // 加密新密码
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      updateData.password = hashedPassword;
    }

    // 重置密码（不需要原密码，只能用于一键登录没有设置过密码的用户）
    if (type === 'resetPassword') {
      if (!newPassword || newPassword.length < 6) {
        return {
          code: 400,
          message: '新密码长度不能少于6个字符'
        };
      }

      // 加密新密码
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      updateData.password = hashedPassword;
    }

    // 修改微信昵称和头像
    if (type === 'wechat' && (nickname || avatarUrl)) {
      if (nickname) updateData.nickname = nickname;
      if (avatarUrl) updateData.avatarUrl = avatarUrl;
    }

    // 如果没有更新数据
    if (Object.keys(updateData).length === 0) {
      return {
        code: 400,
        message: '没有需要更新的数据'
      };
    }

    // 更新用户信息
    await db.collection('users')
      .doc(targetUser._id)
      .update({
        data: {
          ...updateData,
          updateTime: new Date()
        }
      });

    // 返回更新后的用户信息
    const { password: _, ...userInfo } = {
      ...targetUser,
      ...updateData
    };

    return {
      code: 200,
      message: '更新成功',
      data: userInfo
    };

  } catch (err) {
    console.error('更新用户信息失败：', err);
    return {
      code: 500,
      message: '更新失败',
      error: err.message
    };
  }
};
