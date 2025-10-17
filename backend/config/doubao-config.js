// 替换为你的火山引擎AccessKey和配置
module.exports = {
  accessKeyId: "ep-20251017120213-m5ths",
  secretAccessKey: "7adcb8b4-beff-4814-bd8f-cf7fcc5221d6",
  region: "cn-beijing", // 固定地域，不可修改
  baseModel: "Doubao-1.5-vision-pro", // 基础模型名，需与豆包平台一致
  // OSS配置（替换为你的OSS信息）
  ossConfig: {
    bucket: "boiler-damage-ai",
    region: "oss-cn-beijing", // OSS地域
    baseUrl: "https://boiler-damage-ai.oss-cn-beijing.aliyuncs.com/boiler_samples/"
  }
};