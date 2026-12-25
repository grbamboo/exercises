/**
 * 功能描述：管理员添加用户
 * 调用方式：wx.cloud.callFunction({ name: 'addUser', data: { username, password, role } })
 */

const cloud = require('wx-server-sdk');
const bcrypt = require('bcryptjs');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { username, password, role = 'user' } = event;

  console.log('========== addUser 云函数开始 ==========');
  console.log('1. 接收参数:', JSON.stringify({ username, password, role, openid: wxContext.OPENID }));
  console.log('2. OPENID:', wxContext.OPENID);
  console.log('3. APPID:', wxContext.APPID);

  try {
    // 验证管理员权限 - 详细日志
    console.log('4. 开始验证管理员权限...');
    const adminResult = await db.collection('users')
      .where({
        openid: wxContext.OPENID,
        role: 'admin'
      })
      .get();

    console.log('5. 管理员查询结果:', JSON.stringify(adminResult));
    console.log('6. 查询到的管理员数量:', adminResult.data.length);

    if (adminResult.data.length === 0) {
      console.log('7. 权限验证失败：非管理员用户');
      
      // 检查用户当前角色
      const currentUserResult = await db.collection('users')
        .where({
          openid: wxContext.OPENID
        })
        .get();
      console.log('8. 当前用户信息:', JSON.stringify(currentUserResult));

      return {
        code: 403,
        message: '无权限操作，需要管理员权限'
      };
    }

    console.log('9. 权限验证通过，是管理员');

    // 参数校验
    if (!username || !password) {
      console.log('10. 参数校验失败：用户名或密码为空');
      return {
        code: 400,
        message: '用户名和密码不能为空'
      };
    }

    if (username.length < 3 || username.length > 20) {
      console.log('11. 参数校验失败：用户名长度不符合');
      return {
        code: 400,
        message: '用户名长度应为3-20个字符'
      };
    }

    if (password.length < 6) {
      console.log('12. 参数校验失败：密码长度不符合');
      return {
        code: 400,
        message: '密码长度不能少于6个字符'
      };
    }

    if (!['user', 'admin'].includes(role)) {
      console.log('13. 参数校验失败：无效的角色');
      return {
        code: 400,
        message: '无效的用户角色'
      };
    }

    // 检查用户名是否已存在
    console.log('14. 检查用户名是否已存在:', username);
    const existResult = await db.collection('users')
      .where({
        username: username
      })
      .get();

    console.log('15. 用户名查询结果:', JSON.stringify(existResult));

    if (existResult.data.length > 0) {
      console.log('16. 用户名已存在');
      return {
        code: 409,
        message: '用户名已存在'
      };
    }

    // 密码加密
    console.log('17. 开始密码加密...');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    console.log('18. 密码加密完成');

    // 插入新用户
    const createTime = new Date();
    console.log('19. 开始插入新用户...');
    const result = await db.collection('users').add({
      data: {
        username: username,
        password: hashedPassword,
        role: role,
        createTime: createTime,
        updateTime: createTime,
        lastLoginTime: null
      }
    });

    console.log('20. 用户插入成功:', JSON.stringify(result));

    console.log('========== addUser 云函数结束 ==========');

    return {
      code: 200,
      message: '添加成功',
      data: {
        _id: result._id,
        username: username,
        role: role,
        createTime: createTime
      }
    };

  } catch (err) {
    console.error('========== addUser 云函数错误 ==========');
    console.error('错误信息:', err.message);
    console.error('错误堆栈:', err.stack);
    console.error('=========================================');
    
    return {
      code: 500,
      message: '添加用户失败，服务器错误',
      error: err.message
    };
  }
};
