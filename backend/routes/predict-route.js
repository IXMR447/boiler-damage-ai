const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const doubaoService = require('../service/doubao-service');
const fileService = require('../service/file-service');
const doubaoConfig = require('../config/doubao-config');

// 配置multer临时存储
const upload = multer({ dest: path.join(__dirname, '../temp_uploads/') });

/**
 * 损伤识别
 * POST /api/predict
 */
router.post('/', upload.single('file'), async (req, res) => {
  try {
    const file = req.file; // 上传的测试文件
    const modelName = req.body.modelName || doubaoConfig.baseModel; // 选择的模型

    if (!file) {
      return res.json({ success: false, error: '未上传测试文件' });
    }

    // 保存测试文件到临时目录，并生成OSS URL（实际项目需上传到OSS）
    const localPath = fileService.savePredictFile(file);
    // 注意：此处用OSS URL，本地路径仅为示例（豆包无法读取本地文件）
    const imageUrl = `${doubaoConfig.ossConfig.baseUrl}temp/${path.basename(localPath)}`;

    // 调用豆包API进行识别
    const result = await doubaoService.predictDamage(imageUrl, modelName);
    res.json(result);
  } catch (err) {
    console.error('识别路由错误：', err);
    res.json({ success: false, error: '识别失败' });
  }
});

module.exports = router;