const express = require('express');
const cors = require('cors');
const path = require('path');

// 导入路由
const sampleRoute = require('./routes/sample-route');
const finetuneRoute = require('./routes/finetune-route');
const predictRoute = require('./routes/predict-route');

// 初始化App
const app = express();
const port = 3000;

// 中间件
app.use(cors()); // 处理跨域
app.use(express.json()); // 解析JSON请求
app.use(express.urlencoded({ extended: true })); // 解析表单请求

// 挂载路由
app.use('/api/sample', sampleRoute);
app.use('/api/finetune', finetuneRoute);
app.use('/api/predict', predictRoute);

// 静态文件（可选，用于前端部署）
app.use(express.static(path.join(__dirname, '../frontend')));

// 启动服务器
app.listen(port, () => {
  console.log(`后端服务器运行在 http://localhost:${port}`);
});

module.exports = app;