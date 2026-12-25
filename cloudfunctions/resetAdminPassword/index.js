/**
 * 功能描述：重置管理员密码
 * 调用方式：wx.cloud.callFunction({ name: 'resetAdminPassword', data: { username: 'admin', password: '123456' } })
 */

const cloud = require('wx-server-sdk');
const bcrypt = require('bcryptjs');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const { username = 'admin', password = '123456' } = event;

  try {
    // 生成新密码哈希
    const hashedPassword = await bcrypt.hash(password, 10);

    // 查询用户
    const userResult = await db.collection('users')
      .where({ username: username })
      .get();

    if (userResult.data.length === 0) {
      return {
        code: 404,
        message: '用户不存在'
      };
    }

    // 更新密码
    await db.collection('users')
      .doc(userResult.data[0]._id)
      .update({
        data: {
          password: hashedPassword,
          updateTime: new Date()
        }
      });

    return {
      code: 200,
      message: '密码重置成功',
      data: {
        username: username,
        password: password
      }
    };

  } catch (err) {
    console.error('密码重置失败：', err);
    return {
      code: 500,
      message: '密码重置失败',
      error: err.message
    };
  }
};
