/**
 * 功能描述：发送注册审核结果通知（模板消息）
 * 调用方式：wx.cloud.callFunction({ name: 'sendReviewNotice', data: { openid, formId, result, applyTime, remark } })
 * 
 * 模板消息格式：
 * {{keyword1.DATA}} - 审核结果（通过/拒绝）
 * {{keyword2.DATA}} - 申请时间
 * {{keyword3.DATA}} - 审核说明
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

exports.main = async (event, context) => {
  const { openid, formId, result, applyTime, remark } = event;

  try {
    // 参数校验
    if (!openid || !formId || !result) {
      return {
        code: 400,
        message: '参数不完整'
      };
    }

    // 格式化申请时间
    const formatTime = (time) => {
      if (!time) return '未知';
      const date = new Date(time);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    };

    // 准备消息内容
    let noticeContent = '';
    if (result === 'approved') {
      noticeContent = '恭喜！您的注册申请已通过审核。';
    } else if (result === 'rejected') {
      noticeContent = `您的注册申请未通过审核。${remark || '原因：不符合注册条件'}`;
    }

    // 发送订阅消息
    const sendResult = await cloud.openapi.subscribeMessage.send({
      touser: openid,
      page: 'pages/login/login',
      data: {
        keyword1: {
          value: result === 'approved' ? '审核通过' : '审核拒绝'
        },
        keyword2: {
          value: formatTime(applyTime)
        },
        keyword3: {
          value: noticeContent
        }
      },
      templateId: 'SQE3_v6xMNbOegwTGgCXTlqJ4NXXy-K-7Kb1T0t_90g' // 需要替换为实际的模板消息ID
    });

    return {
      code: 200,
      message: '通知发送成功',
      data: {
        msgId: sendResult.msgid
      }
    };

  } catch (err) {
    console.error('发送通知失败：', err);
    return {
      code: 500,
      message: '发送通知失败',
      error: err.message
    };
  }
};
