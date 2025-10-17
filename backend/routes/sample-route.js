const express = require('express');
const router = express.Router();
const multer = require('multer');
const fileService = require('../service/file-service');


const path = require('path'); // 引入 Node.js 内置的 path 模块



// 配置multer临时存储（用于接收上传的样本文件）
const upload = multer({ dest: path.join(__dirname, '../temp_uploads/') });

/**
 * 提交样本
 * POST /api/sample/submit
 */
router.post('/submit', upload.array('sampleFiles'), (req, res) => {
  try {
    const files = req.files; // 上传的样本文件数组
    const label = req.body.damageLabel; // 损伤类型

    if (!files || files.length === 0) {
      return res.json({ success: false, error: '未上传样本文件' });
    }
    if (!label) {
      return res.json({ success: false, error: '未标注损伤类型' });
    }

    // 保存样本文件并生成OSS URL
    fileService.saveSampleFiles(files, label);
    res.json({ success: true, message: `成功保存${files.length}个样本` });
  } catch (err) {
    console.error('样本提交路由错误：', err);
    res.json({ success: false, error: '样本提交失败' });
  }
});

module.exports = router;