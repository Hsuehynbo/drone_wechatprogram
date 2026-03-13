# 使用官方 Node.js 镜像
FROM node:18-alpine

# 设置工作目录
WORKDIR /app

# 复制 package.json 和 package-lock.json
COPY package*.json ./

# 安装依赖
RUN npm install --production

# 复制所有文件
COPY . .

# 暴露端口（微信云托管会自动配置环境变量 PORT）
EXPOSE 3000

# 启动应用
CMD ["node", "server.js"]
