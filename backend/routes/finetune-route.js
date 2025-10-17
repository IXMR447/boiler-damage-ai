const express = require('express');
const router = express.Router();
const doubaoService = require('../service/doubao-service');
const fileService = require('../service/file-service');

/**
 * 启动微调任务
 * POST /api/finetune/start
 */
router.post('/start', async (req, res) => {
  try {
    // 获取所有样本的OSS URL（按类型分组）
    const trainingData = fileService.getSampleOssUrls();
    if (trainingData.length === 0 || trainingData.every(item => item.dataUrls.length === 0)) {
      return res.json({ success: false, error: '无可用训练样本，请先上传样本' });
    }

    // 检查每种类型样本数量（至少3张）
    const insufficientType = trainingData.find(item => item.dataUrls.length < 3);
    if (insufficientType) {
      return res.json({ success: false, error: `「${insufficientType.label}」样本数量不足3张，请补充` });
    }

    // 调用豆包API创建微调任务
    const result = await doubaoService.createFinetuneTask(trainingData);
    res.json(result);
  } catch (err) {
    console.error('启动微调路由错误：', err);
    res.json({ success: false, error: '启动训练失败' });
  }
});

/**
 * 查询微调进度
 * GET /api/finetune/progress?taskId=xxx
 */
router.get('/progress', async (req, res) => {
  try {
    const { taskId } = req.query;
    if (!taskId) {
      return res.json({ success: false, error: '请传入任务ID' });
    }

    // 调用豆包API查询进度
    const result = await doubaoService.getFinetuneProgress(taskId);
    res.json(result);
  } catch (err) {
    console.error('查询微调进度路由错误：', err);
    res.json({ success: false, error: '查询进度失败' });
  }
});

module.exports = router;