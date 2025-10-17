const axios = require('axios');
const CryptoJS = require('crypto-js');
const doubaoConfig = require('../config/doubao-config');

// ---------------------- 1. 基础配置（从修正后的config读取） ----------------------
const API_HOST = 'open.volcengineapi.com'; // 火山引擎API固定网关
const SERVICE = 'doubao'; // 豆包服务名（官方固定值）
const REGION = doubaoConfig.region; // 固定cn-beijing
const ACCESS_KEY = doubaoConfig.accessKeyId; // ep-20251017120213-m5ths
const SECRET_KEY = doubaoConfig.secretAccessKey; // 正确密钥：7adcb8b4-beff-4814-bd8f-cf7fcc5221d6
const BASE_MODEL = doubaoConfig.baseModel; // Doubao-1.5-vision-pro
const OSS_BASE_URL = doubaoConfig.ossConfig.baseUrl; // OSS图片基础地址

/**
 * 生成火山引擎API签名（适配UUID格式密钥，处理特殊字符）
 * @param {Object} params - 所有请求参数（公共+业务）
 * @returns {string} 签名结果（小写十六进制）
 */
function generateVolcSignature(params) {
  // 1. 按参数名ASCII升序排序（严格遵循官方规范）
  const sortedKeys = Object.keys(params).sort((a, b) => a.localeCompare(b));
  // 2. 拼接参数为"key=value&key=value"格式（处理中文/特殊字符编码）
  const signStr = sortedKeys.map(key => {
    const value = typeof params[key] === 'string' 
      ? encodeURIComponent(params[key]) // 编码特殊字符（如URL中的/、?）
      : params[key];
    return `${encodeURIComponent(key)}=${value}`;
  }).join('&');
  // 3. 用正确密钥进行HmacSHA256签名，转小写十六进制（避免大小写问题）
  return CryptoJS.HmacSHA256(signStr, SECRET_KEY).toString(CryptoJS.enc.Hex).toLowerCase();
}

/**
 * 通用API请求函数（适配正确密钥，减少签名错误）
 * @param {string} action - 接口动作（如CreateFinetuneTask）
 * @param {Object} bizParams - 业务参数
 * @returns {Object} 接口返回的业务结果
 */
async function requestDoubaoAPI(action, bizParams = {}) {
  try {
    // 公共参数（固定格式，确保无遗漏）
    const commonParams = {
      Action: action,
      Version: '2024-05-01', // 接口版本（若报错可查官方最新版本）
      Service: SERVICE,
      Region: REGION,
      Timestamp: Date.now().toString(), // 毫秒时间戳（避免时区问题）
      Nonce: Math.random().toString(36).substr(2, 12), // 12位随机字符串（降低重复概率）
      AccessKey: ACCESS_KEY
    };

    // 合并参数并处理格式（对象转JSON字符串，避免URL参数错误）
    const allParams = { ...commonParams };
    Object.keys(bizParams).forEach(key => {
      allParams[key] = typeof bizParams[key] === 'object' 
        ? JSON.stringify(bizParams[key]) // 数组/对象转JSON
        : bizParams[key].toString(); // 其他类型转字符串
    });

    // 生成签名（使用优化后的签名函数）
    allParams.Signature = generateVolcSignature(allParams);

    // 发送POST请求（火山引擎API固定方式）
    const response = await axios({
      method: 'post',
      url: `https://${API_HOST}`,
      params: allParams, // 参数拼在URL后（官方要求）
      headers: { 
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json' // 明确要求返回JSON
      },
      timeout: 30000 // 超时时间30秒（适配图像识别/微调任务的耗时）
    });

    // 处理返回结果（拦截官方错误）
    const { Response } = response.data;
    if (!Response) throw new Error('API返回格式错误，未找到Response字段');
    if (Response.Error) {
      throw new Error(`官方错误: [${Response.Error.Code}] ${Response.Error.Message}`);
    }
    return Response.Result;
  } catch (err) {
    console.error(`API调用失败（${action}）:`, err.message);
    throw err; // 抛出错误让上层处理
  }
}

// ---------------------- 2. 业务函数（无需修改，直接复用） ----------------------
/**
 * 创建微调任务（用配置中的基础模型和OSS图片）
 * @param {Array} trainingData - 训练数据（[{label: "裂纹", dataUrls: ["图片文件名.jpg"]}]）
 * @returns {Object} 任务结果
 */
async function createFinetuneTask(trainingData) {
  try {
    // 拼接OSS完整图片URL
    const formattedData = trainingData.map(item => ({
      label: item.label,
      dataUrls: item.dataUrls.map(fileName => `${OSS_BASE_URL}${fileName}`)
    }));

    const result = await requestDoubaoAPI('CreateFinetuneTask', {
      task_name: `锅炉损伤训练_${Date.now()}`,
      base_model: BASE_MODEL,
      training_data: formattedData,
      epochs: 5,
      learning_rate: 0.001
    });

    return { success: true, taskId: result.task_id || '' };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 查询微调进度
 * @param {string} taskId - 微调任务ID
 * @returns {Object} 进度信息
 */
async function getFinetuneProgress(taskId) {
  try {
    const result = await requestDoubaoAPI('GetFinetuneTask', { task_id: taskId });

    let progress = 0;
    if (result.status === 'RUNNING') progress = result.training_progress || 0;
    if (result.status === 'SUCCEEDED') progress = 100;

    return {
      success: true,
      progress: progress,
      status: result.status || 'UNKNOWN',
      modelName: result.finetuned_model || ''
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 锅炉损伤识别（用正确密钥调用模型）
 * @param {string} imageFileName - OSS图片文件名
 * @param {string} [modelName] - 模型名（默认用基础模型）
 * @returns {Object} 识别结果
 */
async function predictDamage(imageFileName, modelName = BASE_MODEL) {
  try {
    const imageUrl = `${OSS_BASE_URL}${imageFileName}`;
    const result = await requestDoubaoAPI('ImageUnderstanding', {
      model: modelName,
      prompt: '你是工业锅炉损伤识别专家，仅返回JSON，不要额外内容：{"damageType":"裂纹/腐蚀/磨损/未识别","confidence":0.0-1.0,"damageDesc":"描述损伤位置和特征"}',
      image_url: imageUrl
    });

    // 解析AI返回（去除多余字符）
    const aiContent = (result.content || '').replace(/[\n\s"]/g, '').replace(/'/g, '"');
    const damageResult = JSON.parse(
      aiContent || '{"damageType":"未识别","confidence":0,"damageDesc":"识别失败"}'
    );

    return { success: true, ...damageResult };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

module.exports = {
  createFinetuneTask,
  getFinetuneProgress,
  predictDamage
};