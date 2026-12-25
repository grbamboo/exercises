/**
 * 功能描述：用户登录验证
 * 调用方式：wx.cloud.callFunction({ name: 'userLogin', data: { username, password } })
 * 上传步骤：
 *   1. 在微信开发者工具中，右键点击cloudfunctions文件夹，选择"新建Node.js云函数"，命名为userLogin
 *   2. 将本代码复制到index.js中
 *   3. 右键userLogin文件夹，选择"上传并部署：云端安装依赖"
 * 编程语言：JavaScript (Node.js)
 * 数据库：微信云开发数据库（集合名：users）
 * 注意事项：密码使用bcrypt加密存储，需要进行密码验证；首次部署需要管理员账号初始化
 */

const cloud = require('wx-server-sdk');
const bcrypt = require('bcryptjs');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { username, password } = event;

  try {
    // 参数校验
    if (!username || !password) {
      return {
        code: 400,
        message: '用户名和密码不能为空'
      };
    }

    // 查询用户
    const userResult = await db.collection('users')
      .where({
        username: username
      })
      .get();

    if (userResult.data.length === 0) {
      return {
        code: 404,
        message: '用户不存在'
      };
    }

    const user = userResult.data[0];

    // 检查用户审核状态
    if (user.status === 'pending') {
      return {
        code: 403,
        message: '您的注册申请正在审核中，请耐心等待',
        status: 'pending'
      };
    }

    if (user.status === 'rejected') {
      return {
        code: 403,
        message: '您的注册申请已被拒绝，请联系管理员',
        status: 'rejected'
      };
    }

    // 验证密码
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return {
        code: 401,
        message: '密码错误'
      };
    }

    // 更新最后登录时间
    await db.collection('users')
      .doc(user._id)
      .update({
        data: {
          lastLoginTime: db.serverDate()
        }
      });

    // 返回用户信息（不包含密码）
    const { password: _, ...userInfo } = user;

    return {
      code: 200,
      message: '登录成功',
      data: {
        ...userInfo,
        openid: wxContext.OPENID
      }
    };

  } catch (err) {
    console.error('登录失败：', err);
    return {
      code: 500,
      message: '登录失败，服务器错误',
      error: err.message
    };
  }
};
