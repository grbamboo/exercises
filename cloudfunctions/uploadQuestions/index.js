/**
 * 功能描述：通过Excel导入题库
 * 调用方式：wx.cloud.callFunction({ name: 'uploadQuestions', data: { fileID, bankName, category } })
 * 上传步骤：
 *   1. 在微信开发者工具中，右键点击cloudfunctions文件夹，选择"新建Node.js云函数"，命名为uploadQuestions
 *   2. 将本代码复制到index.js中
 *   3. 右键uploadQuestions文件夹，选择"上传并部署：云端安装依赖"
 * 编程语言：JavaScript (Node.js)
 * 数据库：微信云开发数据库（集合名：questions, question_banks）
 * 注意事项：需要先上传Excel文件到云存储；Excel格式需符合模板要求；支持题目类型：单选、多选、填空、判断、简答
 */

const cloud = require('wx-server-sdk');
const XLSX = require('xlsx');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

/**
 * 安全的字符串清理函数
 */
const cleanString = (val) => {
  if (val === null || val === undefined) return '';
  let str = String(val);
  // 移除开头和结尾的引号
  if (str.startsWith('"') && str.endsWith('"')) {
    str = str.slice(1, -1);
  }
  if (str.startsWith("'") && str.endsWith("'")) {
    str = str.slice(1, -1);
  }
  // 清理转义字符和多余空白
  str = str.replace(/^[\s\r\n]+|[\s\r\n]+$/g, '');
  str = str.replace(/\\"/g, '"');
  return str;
};

exports.main = async (event, context) => {
  const { fileID, bankName, category = '通用' } = event;

  try {
    // 参数校验
    if (!fileID || !bankName) {
      return {
        code: 400,
        message: '文件ID和题库名称不能为空'
      };
    }

    // 从云存储下载文件
    const fileResult = await cloud.downloadFile({
      fileID: fileID
    });

    const buffer = fileResult.fileContent;

    // 解析Excel/XLSX
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    
    // 使用范围方式读取，确保正确处理每个单元格
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
    const headers = [];
    
    // 读取表头 (第一行)
    for (let C = range.s.c; C <= range.e.c; C++) {
      const cellAddress = XLSX.utils.encode_cell({ r: 0, c: C });
      const cell = worksheet[cellAddress];
      headers[C] = cell ? cleanString(cell.v) : '';
    }
    
    // 找到关键列的索引
    const colMap = {
      question: headers.findIndex(h => h === '题目'),
      type: headers.findIndex(h => h === '类型'),
      answer: headers.findIndex(h => h === '答案'),
      optionA: headers.findIndex(h => h === '选项A'),
      optionB: headers.findIndex(h => h === '选项B'),
      optionC: headers.findIndex(h => h === '选项C'),
      optionD: headers.findIndex(h => h === '选项D'),
      explanation: headers.findIndex(h => h === '解析'),
      difficulty: headers.findIndex(h => h === '难度')
    };
    
    // 验证必需列是否存在
    if (colMap.question === -1 || colMap.type === -1 || colMap.answer === -1) {
      return {
        code: 400,
        message: 'Excel格式错误：缺少必需列（题目、类型、答案）',
        debug: { headers: headers.slice(0, 10), colMap }
      };
    }
    
    // 读取数据行
    const jsonData = [];
    for (let R = range.s.r + 1; R <= range.e.r; R++) {
      const row = {};
      let hasData = false;
      
      for (let C = range.s.c; C <= range.e.c; C++) {
        const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
        const cell = worksheet[cellAddress];
        const value = cell ? cleanString(cell.v) : '';
        
        if (C === colMap.question) {
          row['题目'] = value;
          if (value) hasData = true;
        } else if (C === colMap.type) {
          row['类型'] = value;
        } else if (C === colMap.answer) {
          row['答案'] = value;
        } else if (C === colMap.optionA) {
          row['选项A'] = value;
        } else if (C === colMap.optionB) {
          row['选项B'] = value;
        } else if (C === colMap.optionC) {
          row['选项C'] = value;
        } else if (C === colMap.optionD) {
          row['选项D'] = value;
        } else if (C === colMap.explanation) {
          row['解析'] = value;
        } else if (C === colMap.difficulty) {
          row['难度'] = value;
        }
      }
      
      if (hasData) {
        jsonData.push(row);
      }
    }

    // 验证Excel数据格式
    if (jsonData.length === 0) {
      return {
        code: 400,
        message: 'Excel文件为空或格式错误'
      };
    }

    // 创建题库记录
    const createTime = new Date();
    const bankResult = await db.collection('question_banks').add({
      data: {
        name: bankName,
        category: category,
        questionCount: jsonData.length,
        createTime: createTime,
        updateTime: createTime
      }
    });

    const bankId = bankResult._id;
    const questionIds = [];

    // 题目类型映射
    const typeMap = {
      '单选': 'single',
      '多选': 'multiple',
      '填空': 'fill',
      '填空题': 'fill',
      '判断': 'judge',
      '判断题': 'judge',
      '简答': 'essay',
      '简答题': 'essay'
    };

    // 难度映射
    const difficultyMap = {
      '简单': 'easy',
      '中等': 'medium',
      '困难': 'hard',
      '简单\r\n': 'easy',
      '中等\r\n': 'medium',
      '困难\r\n': 'hard'
    };

    // 批量插入题目
    let successCount = 0;
    let errorCount = 0;
    const errors = [];

    for (let i = 0; i < jsonData.length; i++) {
      const row = jsonData[i];
      
      // 验证必需字段
      if (!row['题目'] || !row['类型'] || !row['答案']) {
        errors.push({ row: i + 2, error: '缺少必需字段' });
        errorCount++;
        continue;
      }

      // 标准化题目类型
      let type = String(row['类型']).trim();
      type = typeMap[type] || 'single';

      // 处理选项（单选和多选）
      let options = [];
      if (type === 'single' || type === 'multiple') {
        if (row['选项A']) options.push(row['选项A']);
        if (row['选项B']) options.push(row['选项B']);
        if (row['选项C']) options.push(row['选项C']);
        if (row['选项D']) options.push(row['选项D']);
      }

      // 处理难度
      let difficulty = String(row['难度'] || 'medium').trim();
      difficulty = difficultyMap[difficulty] || 'medium';

      try {
        // 插入题目
        const questionResult = await db.collection('questions').add({
          data: {
            bankId: bankId,
            bankName: bankName,
            type: type,
            question: String(row['题目']).trim(),
            options: options,
            answer: String(row['答案']).trim(),
            explanation: row['解析'] || '',
            difficulty: difficulty,
            createTime: createTime
          }
        });

        questionIds.push(questionResult._id);
        successCount++;
      } catch (err) {
        errors.push({ row: i + 2, error: err.message });
        errorCount++;
      }
    }

    // 更新题库统计
    const typeCount = {
      single: 0,
      multiple: 0,
      fill: 0,
      judge: 0,
      essay: 0
    };

    try {
      const questions = await db.collection('questions')
        .where({ bankId: bankId })
        .get();

      questions.data.forEach(q => {
        if (typeCount[q.type] !== undefined) {
          typeCount[q.type]++;
        }
      });
    } catch (err) {
      console.error('统计题目数量失败：', err);
    }

    await db.collection('question_banks')
      .doc(bankId)
      .update({
        data: {
          questionCount: successCount,
          typeCount: typeCount
        }
      });

    return {
      code: 200,
      message: `导入完成：成功${successCount}道，失败${errorCount}道`,
      data: {
        bankId: bankId,
        bankName: bankName,
        successCount: successCount,
        errorCount: errorCount,
        typeCount: typeCount,
        errors: errors.slice(0, 10) // 只返回前10个错误
      }
    };

  } catch (err) {
    console.error('导入题库失败：', err);
    return {
      code: 500,
      message: '导入题库失败，服务器错误',
      error: err.message
    };
  }
};
