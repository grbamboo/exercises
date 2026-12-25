/**
 * 功能描述：生成主管理员邀请码（仅主管理员可用）
 * 调用方式：wx.cloud.callFunction({ name: 'generateInvitationCode' })
 * 邀请码用于注册新的主管理员，只能使用一次，时效10分钟
 * 注意：主管理员邀请码不需要选择权限，注册时自动拥有所有权限
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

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
        message: '无权限，只有管理员可以生成邀请码'
      };
    }

    const user = userResult.data[0];

    // 2. 必须是主管理员才能生成邀请码
    if (user.adminType !== 'main') {
      return {
        code: 403,
        message: '只有主管理员可以生成邀请码'
      };
    }

    // 3. 生成6位随机邀请码
    const generateCode = () => {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return code;
    };

    let code;
    let attempts = 0;
    const maxAttempts = 10;

    // 确保邀请码唯一（只检查未使用的邀请码）
    while (attempts < maxAttempts) {
      code = generateCode();
      const existResult = await db.collection('invitationCodes')
        .where({
          code: code,
          status: 'unused'
        })
        .get();

      if (existResult.data.length === 0) {
        break;
      }
      attempts++;
    }

    if (attempts >= maxAttempts) {
      return {
        code: 500,
        message: '生成邀请码失败，请稍后重试'
      };
    }

    // 4. 计算10分钟后的过期时间
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    // 5. 保存邀请码（用于注册主管理员）
    const result = await db.collection('invitationCodes').add({
      data: {
        code: code,
        adminType: 'main', // 用于注册主管理员
        status: 'unused',
        usedByOpenid: null,
        usedAt: null,
        expiresAt: expiresAt, // 10分钟后过期
        createdByOpenid: openid,
        createdAt: new Date()
      }
    });

    return {
      code: 200,
      message: '邀请码生成成功',
      data: {
        _id: result._id,
        code: code,
        expiresAt: expiresAt,
        createdAt: new Date()
      }
    };

  } catch (err) {
    console.error('生成邀请码失败：', err);
    return {
      code: 500,
      message: '生成邀请码失败',
      error: err.message
    };
  }
};
