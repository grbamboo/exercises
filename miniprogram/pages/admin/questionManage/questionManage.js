// pages/admin/questionManage/questionManage.js
const app = getApp();

Page({
  data: {
    questionBanks: []
  },

  onLoad() {
    // 检查管理员权限
    if (!app.globalData.isAdmin) {
      wx.showModal({
        title: '提示',
        content: '需要管理员权限才能访问此页面',
        showCancel: false,
        success: () => {
          wx.navigateBack();
        }
      });
      return;
    }

    // 检查题库管理权限（子管理员需要）
    if (!app.checkPermission('questionManagement')) {
      wx.showModal({
        title: '提示',
        content: '您没有题库管理权限',
        showCancel: false,
        success: () => {
          wx.navigateBack();
        }
      });
      return;
    }

    this.loadQuestionBanks();
  },

  onShow() {
    if (app.globalData.isAdmin) {
      this.loadQuestionBanks();
    }
  },

  // 加载题库列表
  loadQuestionBanks() {
    wx.cloud.callFunction({
      name: 'getQuestions',
      data: {
        action: 'banks'
      }
    }).then(res => {
      if (res.result.code === 200) {
        this.setData({
          questionBanks: res.result.data
        });
      }
    }).catch(err => {
      console.error('加载题库列表失败：', err);
    });
  },

  // 导入题库
  onUploadBank() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['xlsx', 'xls', 'csv']
    }).then(res => {
      if (res.tempFiles.length > 0) {
        const tempFilePath = res.tempFiles[0].path;

        // 上传文件到云存储
        wx.cloud.uploadFile({
          cloudPath: `questions/${Date.now()}_${res.tempFiles[0].name}`,
          filePath: tempFilePath
        }).then(uploadRes => {
          const fileID = uploadRes.fileID;

          // 输入题库名称
          wx.showModal({
            title: '导入题库',
            editable: true,
            placeholderText: '请输入题库名称',
            success: (modalRes) => {
              if (modalRes.confirm && modalRes.content) {
                wx.showLoading({ title: '导入中...' });

                // 调用云函数导入
                wx.cloud.callFunction({
                  name: 'uploadQuestions',
                  data: {
                    fileID: fileID,
                    bankName: modalRes.content,
                    category: '通用'
                  }
                }).then(res => {
                  wx.hideLoading();

                  if (res.result.code === 200) {
                    wx.showToast({
                      title: `成功导入${res.result.data.questionCount}道题目`,
                      icon: 'success'
                    });
                    this.loadQuestionBanks();
                  } else {
                    wx.showToast({
                      title: res.result.message || '导入失败',
                      icon: 'none'
                    });
                  }
                }).catch(err => {
                  wx.hideLoading();
                  console.error('导入题库失败：', err);
                  wx.showToast({
                    title: '导入失败，请重试',
                    icon: 'none'
                  });
                });
              }
            }
          });
        });
      }
    }).catch(err => {
      console.error('选择文件失败：', err);
    });
  },

  // 下载模板
  onDownloadTemplate() {
    wx.showModal({
      title: '导入模板格式说明',
      content: '模板格式：\n题目,类型,答案,选项A,选项B,选项C,选项D,解析,难度\n\n【单选题】答案填写选项字母(A/B/C/D)\n【多选题】答案填写所有正确选项(如:ABC)\n【判断题】答案填写true或false\n【填空题】答案填写在"答案"列\n【简答题】答案填写在"答案"列\n\n难度：简单、中等、困难',
      confirmText: '下载模板',
      success: (res) => {
        if (res.confirm) {
          this.downloadTemplateFile();
        }
      }
    });
  },

  // 下载模板文件
  downloadTemplateFile() {
    wx.showLoading({ title: '生成模板...' });

    const templateContent = 
      '题目,类型,答案,选项A,选项B,选项C,选项D,解析,难度\n' +
      '以下哪个是JavaScript数据类型？,单选,A,String,Number,Boolean,All of above,JavaScript基本数据类型,简单\n' +
      '下列哪些是JS基本数据类型？,多选,ABC,String,Number,Boolean,Object,String、Number、Boolean是基本类型,中等\n' +
      'JavaScript是一种弱类型语言,判断,true,正确,错误,无,无,弱类型语言指类型可以自动转换,简单\n' +
      'JavaScript中声明变量的关键字有哪些？,填空,var,let,const,无,无,var、let、const用于声明变量,中等\n' +
      '简述var和let的区别,简答,var是函数作用域，let是块级作用域,无,无,无,无,两者主要区别在于作用域不同,困难';

    const fileManager = wx.getFileSystemManager();
    // 使用 .csv 扩展名，内容就是标准 CSV 格式（Excel 可直接编辑）
    const filePath = `${wx.env.USER_DATA_PATH}/questions_template.csv`;

    const bom = '\ufeff';
    const contentWithBom = bom + templateContent;

    fileManager.writeFile({
      filePath: filePath,
      data: contentWithBom,
      encoding: 'utf-8',
      success: () => {
        wx.hideLoading();
        // 使用 app.js 中的统一方法：PC端弹出保存对话框，手机端打开预览
        const app = getApp();
        app.saveOrOpenFile(filePath, 'csv', '模板已保存');
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('生成模板失败：', err);
        wx.showToast({
          title: '生成模板失败',
          icon: 'none'
        });
      }
    });
  },

  // 删除题库
  onDeleteBank(e) {
    const bankId = e.currentTarget.dataset.id;

    wx.showModal({
      title: '确认删除',
      content: '确定要删除该题库及其所有题目吗？删除后无法恢复',
      success: (res) => {
        if (res.confirm) {
          wx.cloud.callFunction({
            name: 'deleteQuestionBank',
            data: {
              bankId: bankId
            }
          }).then(res => {
            if (res.result.code === 200) {
              wx.showToast({
                title: '删除成功',
                icon: 'success'
              });
              this.loadQuestionBanks();
            } else {
              wx.showToast({
                title: res.result.message || '删除失败',
                icon: 'none'
              });
            }
          }).catch(err => {
            console.error('删除题库失败：', err);
            wx.showToast({
              title: '删除失败，请重试',
              icon: 'none'
            });
          });
        }
      }
    });
  }
});