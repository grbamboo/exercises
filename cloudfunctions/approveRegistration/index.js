/**
 * 功能描述：管理员通过注册申请
 * 调用方式：wx.cloud.callFunction({ name: 'approveRegistration', data: { applicationId } })
 * 流程：管理员审核通过 → 更新状态为approved → 发送模板消息通知用户
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { applicationId } = event;

  try {
    // 参数校验
    if (!applicationId) {
      return {
        code: 400,
        message: '申请ID不能为空'
      };
    }

    // 查询申请记录
    const applicationResult = await db.collection('registrationApplications')
      .doc(applicationId)
      .get();

    if (!applicationResult.data) {
      return {
        code: 404,
        message: '申请记录不存在'
      };
    }

    const application = applicationResult.data;

    // 检查状态
    if (application.status !== 'pending') {
      return {
        code: 400,
        message: '该申请已审核过，无需重复操作'
      };
    }

    const reviewTime = new Date();

    // 1. 更新申请记录状态为approved
    await db.collection('registrationApplications')
      .doc(applicationId)
      .update({
        data: {
          status: 'approved',
          reviewTime: reviewTime,
          reviewBy: wxContext.OPENID
        }
      });

    // 2. 更新users表中的状态
    await db.collection('users')
      .where({
        applicationId: applicationId
      })
      .update({
        data: {
          status: 'approved',
          updateTime: reviewTime
        }
      });

    // 3. 发送模板消息通知用户
    if (application.formId && application.openid) {
      try {
        await cloud.openapi.uniformMessage.send({
          touser: application.openid,
          msgtype: 'miniprogram_nickname',
          miniprogram_nickname: {
            nickname_string: `您的注册申请已通过审核！`
          }
        });
      } catch (msgErr) {
        console.error('发送通知失败：', msgErr);
        // 通知发送失败不影响主流程
      }
    }

    return {
      code: 200,
      message: '已通过该申请',
      data: {
        applicationId: applicationId,
        username: application.username,
        reviewTime: reviewTime
      }
    };

  } catch (err) {
    console.error('审核通过操作失败：', err);
    return {
      code: 500,
      message: '操作失败，服务器错误',
      error: err.message
    };
  }
};
