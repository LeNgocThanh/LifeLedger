const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Mobile không dùng mã của web. Bỏ qua thư mục này để Metro không phải quét và theo dõi hàng nghìn tệp build của Next.js.
const webFolder = path.resolve(__dirname, "../web");
config.watchFolders = config.watchFolders.filter((folder) => path.resolve(folder) !== webFolder);

module.exports = config;
