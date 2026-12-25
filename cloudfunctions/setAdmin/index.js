/**
 * 功能描述：设置/删除管理员
 * 调用方式：wx.cloud.callFunction({ name: 'setAdmin', data: { action: 'set'|'delete', userId } })
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, userId } = event;

  console.log('========== setAdmin 云函数开始 ==========');
  console.log('1. 动作:', action);
  console.log('2. 用户ID:', userId);
  console.log('3. 调用者OPENID:', wxContext.OPENID);

  try {
    // 验证管理员权限
    const adminCheck = await db.collection('users')
      .where({
        openid: wxContext.OPENID,
        role: 'admin'
      })
      .get();

    console.log('4. 管理员验证结果:', JSON.stringify(adminCheck));

    if (adminCheck.data.length === 0) {
      console.log('5. 无权限，不是管理员');
      return {
        code: 403,
        message: '无权限操作，需要管理员权限'
      };
    }

    console.log('6. 权限验证通过');

    if (!userId) {
      return {
        code: 400,
        message: '用户ID不能为空'
      };
    }

    if (action === 'set') {
      // 设置为管理员
      console.log('7. 执行设置管理员操作');
      const result = await db.collection('users').doc(userId).update({
        data: {
          role: 'admin',
          updateTime: new Date()
        }
      });
      
      console.log('8. 更新结果:', JSON.stringify(result));
      
      return {
        code: 200,
        message: '设置管理员成功',
        data: result
      };

    } else if (action === 'delete') {
      // 删除管理员权限
      console.log('7. 执行删除管理员操作');
      const result = await db.collection('users').doc(userId).update({
        data: {
          role: 'user',
          updateTime: new Date()
        }
      });
      
      console.log('8. 更新结果:', JSON.stringify(result));
      
      return {
        code: 200,
        message: '删除管理员成功',
        data: result
      };

    } else {
      return {
        code: 400,
        message: '无效的操作类型'
      };
    }

  } catch (err) {
    console.error('========== setAdmin 云函数错误 ==========');
    console.error('错误信息:', err.message);
    console.error('错误堆栈:', err.stack);
    
    return {
      code: 500,
      message: '操作失败，服务器错误',
      error: err.message
    };
  }
};
