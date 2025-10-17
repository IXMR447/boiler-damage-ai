const fs = require('fs');
const path = require('path');
const doubaoConfig = require('../config/doubao-config');

// 样本存储根目录
const SAMPLE_ROOT_DIR = path.join(__dirname, '../boiler_samples');
// 临时文件目录
const TEMP_UPLOAD_DIR = path.join(__dirname, '../temp_uploads');

// 初始化文件夹
function initDirs() {
  [SAMPLE_ROOT_DIR, TEMP_UPLOAD_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
}
initDirs();

/**
 * 保存样本文件到对应类型文件夹
 * @param {Array} files - multer上传的文件数组
 * @param {string} label - 损伤类型（crack/corrosion/wear）
 * @returns {Array} - 保存的文件信息（含OSS URL）
 */
function saveSampleFiles(files, label) {
  const labelDir = path.join(SAMPLE_ROOT_DIR, label);
  if (!fs.existsSync(labelDir)) fs.mkdirSync(labelDir);

  // 生成文件信息（含OSS URL）
  return files.map(file => {
    const fileName = `${Date.now()}-${path.basename(file.originalname)}`;
    const targetPath = path.join(labelDir, fileName);
    fs.renameSync(file.path, targetPath); // 从临时目录移动到样本目录

    // 生成OSS URL（替换为实际逻辑，此处为示例）
    const ossUrl = `${doubaoConfig.ossConfig.baseUrl}${label}/${fileName}`;
    return { localPath: targetPath, ossUrl: ossUrl };
  });
}

/**
 * 保存测试文件到临时目录
 * @param {Object} file - multer上传的文件
 * @returns {string} - 临时文件路径
 */
function savePredictFile(file) {
  const fileName = `${Date.now()}-${path.basename(file.originalname)}`;
  const targetPath = path.join(TEMP_UPLOAD_DIR, fileName);
  fs.renameSync(file.path, targetPath);
  return targetPath;
}

/**
 * 获取所有样本的OSS URL（按类型分组）
 * @returns {Array} - 训练数据格式（[{label: "", dataUrls: []}]）
 */
function getSampleOssUrls() {
  const labelDirs = fs.readdirSync(SAMPLE_ROOT_DIR);
  return labelDirs.map(label => {
    const labelDir = path.join(SAMPLE_ROOT_DIR, label);
    const files = fs.readdirSync(labelDir);
    const dataUrls = files.map(file => {
      return `${doubaoConfig.ossConfig.baseUrl}${label}/${file}`;
    });
    // 标签转中文（与前端一致）
    const labelText = { crack: '裂纹', corrosion: '腐蚀', wear: '磨损' }[label] || label;
    return { label: labelText, dataUrls: dataUrls };
  });
}

module.exports = {
  saveSampleFiles,
  savePredictFile,
  getSampleOssUrls
};