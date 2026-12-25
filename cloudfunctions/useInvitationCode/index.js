/**
 * 功能描述：使用邀请码注册主管理员
 * 调用方式：wx.cloud.callFunction({ name: 'useInvitationCode', data: { code, username, nickname, avatarUrl } })
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { code, username, nickname, avatarUrl } = event;

  try {
    // 1. 参数校验
    if (!code) {
      return {
        code: 400,
        message: '邀请码不能为空'
      };
    }

    if (!username) {
      return {
        code: 400,
        message: '用户名不能为空'
      };
    }

    if (username.length < 3 || username.length > 20) {
      return {
        code: 400,
        message: '用户名长度应为3-20个字符'
      };
    }

    // 2. 查询邀请码
    const codeResult = await db.collection('invitationCodes')
      .where({
        code: code,
        status: 'unused'
      })
      .get();

    if (codeResult.data.length === 0) {
      return {
        code: 404,
        message: '邀请码无效或已被使用'
      };
    }

    const invitationCode = codeResult.data[0];

    // 2.1 检查邀请码是否过期
    const now = new Date();
    if (invitationCode.expiresAt && new Date(invitationCode.expiresAt) < now) {
      return {
        code: 410,
        message: '邀请码已过期'
      };
    }

    // 3. 检查用户是否已存在
    const existUser = await db.collection('users')
      .where({
        openid: openid
      })
      .get();

    if (existUser.data.length > 0) {
      return {
        code: 409,
        message: '您已完成注册，无需使用邀请码'
      };
    }

    // 4. 检查用户名是否已被使用
    const existUsername = await db.collection('users')
      .where({
        username: username
      })
      .get();

    if (existUsername.data.length > 0) {
      return {
        code: 409,
        message: '用户名已被使用'
      };
    }

    // 5. 更新邀请码状态
    await db.collection('invitationCodes').doc(invitationCode._id).update({
      data: {
        status: 'used',
        usedByOpenid: openid,
        usedAt: now
      }
    });

    // 6. 创建主管理员用户
    const userResult = await db.collection('users').add({
      data: {
        username: username,
        openid: openid,
        nickname: nickname || null,
        avatarUrl: avatarUrl || null,
        role: 'admin',
        status: 'approved',
        adminType: 'main', // 注册为主管理员
        permissions: {
          userManagement: true,
          questionManagement: true,
          statistics: true,
          exportData: true
        },
        createdBy: invitationCode.createdByOpenid,
        usernameSet: true,
        createTime: now,
        updateTime: now,
        lastLoginTime: null
      }
    });

    return {
      code: 200,
      message: '注册成功，您已成为主管理员',
      data: {
        _id: userResult._id,
        username: username,
        role: 'admin',
        adminType: 'main',
        permissions: {
          userManagement: true,
          questionManagement: true,
          statistics: true,
          exportData: true
        }
      }
    };

  } catch (err) {
    console.error('使用邀请码失败：', err);
    return {
      code: 500,
      message: '注册失败',
      error: err.message
    };
  }
};
