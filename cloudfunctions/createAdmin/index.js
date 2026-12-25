/**
 * 功能描述：创建初始管理员账号
 * 调用方式：wx.cloud.callFunction({ name: 'createAdmin', data: { username, password } })
 * 上传步骤：
 *   1. 在微信开发者工具中，右键点击cloudfunctions文件夹，选择"新建Node.js云函数"，命名为createAdmin
 *   2. 将本代码复制到index.js中
 *   3. 右键createAdmin文件夹，选择"上传并部署：云端安装依赖"
 * 编程语言：JavaScript (Node.js)
 * 数据库：微信云开发数据库（集合名：users）
 * 注意事项：此函数用于初始化系统管理员账号；密码使用bcrypt加密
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
    // 检查用户名是否已存在
    const existResult = await db.collection('users')
      .where({
        username: username
      })
      .get();

    if (existResult.data.length > 0) {
      return {
        code: 409,
        message: '用户名已存在',
        data: {
          username: username,
          role: existResult.data[0].role
        }
      };
    }

    // 密码加密
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 插入管理员账号
    const createTime = new Date();
    const result = await db.collection('users').add({
      data: {
        username: username,
        password: hashedPassword,
        role: 'admin',
        openid: null, // 初始管理员没有openid绑定
        createTime: createTime,
        updateTime: createTime,
        lastLoginTime: null
      }
    });

    return {
      code: 200,
      message: '管理员账号创建成功',
      data: {
        _id: result._id,
        username: username,
        role: 'admin',
        createTime: createTime,
        note: '请尽快登录并修改默认密码'
      }
    };

  } catch (err) {
    console.error('创建管理员失败：', err);
    return {
      code: 500,
      message: '创建管理员失败，服务器错误',
      error: err.message
    };
  }
};
