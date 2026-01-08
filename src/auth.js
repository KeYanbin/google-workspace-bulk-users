/**
 * Google Admin SDK 认证模块
 * 支持两种认证方式：
 * 1. 服务账号 + 域范围委托 (用于自动化)
 * 2. OAuth 用户凭据 (用于交互式登录)
 */

import { google } from 'googleapis';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { createInterface } from 'readline';

// OAuth 作用域
const SCOPES = [
  'https://www.googleapis.com/auth/admin.directory.user'
];

// Token 存储路径
const TOKEN_PATH = './token.json';

/**
 * 创建已授权的 Admin SDK 客户端 (OAuth 用户凭据方式)
 * @param {string} credentialsPath - OAuth 客户端凭据文件路径
 * @returns {Promise<admin_directory_v1.Admin>} Admin SDK 客户端
 */
export async function createAdminClientWithOAuth(credentialsPath) {
  // 读取 OAuth 客户端凭据
  const credentials = JSON.parse(readFileSync(credentialsPath, 'utf8'));

  // 支持 web 或 installed 类型的客户端
  const { client_id, client_secret, redirect_uris } =
    credentials.installed || credentials.web;

  const oauth2Client = new google.auth.OAuth2(
    client_id,
    client_secret,
    redirect_uris?.[0] || 'http://localhost'
  );

  // 尝试加载已保存的 token
  if (existsSync(TOKEN_PATH)) {
    const token = JSON.parse(readFileSync(TOKEN_PATH, 'utf8'));
    oauth2Client.setCredentials(token);

    // 检查 token 是否过期，如果过期则刷新
    if (token.expiry_date && new Date().getTime() > token.expiry_date) {
      console.log('  🔄 Token 已过期，正在刷新...');
      const { credentials: newToken } = await oauth2Client.refreshAccessToken();
      oauth2Client.setCredentials(newToken);
      writeFileSync(TOKEN_PATH, JSON.stringify(newToken));
    }
  } else {
    // 需要用户授权
    const token = await getNewToken(oauth2Client);
    oauth2Client.setCredentials(token);
  }

  // 创建并返回 Admin SDK 客户端
  const admin = google.admin({
    version: 'directory_v1',
    auth: oauth2Client
  });

  return admin;
}

/**
 * 获取新的授权 token (交互式)
 * @param {OAuth2Client} oauth2Client 
 * @returns {Promise<Object>} token
 */
async function getNewToken(oauth2Client) {
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent'
  });

  console.log('\n════════════════════════════════════════════════════════════════');
  console.log('                    需要授权访问                                  ');
  console.log('════════════════════════════════════════════════════════════════\n');
  console.log('请在浏览器中打开以下链接并完成登录授权：\n');
  console.log(`  ${authUrl}\n`);
  console.log('授权后，将页面显示的授权码粘贴到下方：\n');

  const code = await askQuestion('请输入授权码: ');

  const { tokens } = await oauth2Client.getToken(code);

  // 保存 token 以便下次使用
  writeFileSync(TOKEN_PATH, JSON.stringify(tokens));
  console.log('\n✅ 授权成功！Token 已保存到 token.json\n');

  return tokens;
}

/**
 * 命令行询问用户输入
 * @param {string} question 
 * @returns {Promise<string>}
 */
function askQuestion(question) {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise(resolve => {
    rl.question(question, answer => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

/**
 * 创建已授权的 Admin SDK 客户端 (服务账号方式)
 * @param {string} keyFilePath - 服务账号密钥文件路径
 * @param {string} adminEmail - 用于委托的管理员邮箱
 * @returns {Promise<admin_directory_v1.Admin>} Admin SDK 客户端
 */
export async function createAdminClientWithServiceAccount(keyFilePath, adminEmail) {
  // 读取服务账号密钥文件
  const keyFile = JSON.parse(readFileSync(keyFilePath, 'utf8'));

  // 创建 JWT 客户端，配置域范围委托
  const auth = new google.auth.JWT({
    email: keyFile.client_email,
    key: keyFile.private_key,
    scopes: SCOPES,
    subject: adminEmail
  });

  await auth.authorize();

  const admin = google.admin({
    version: 'directory_v1',
    auth
  });

  return admin;
}

// 保持向后兼容
export const createAdminClient = createAdminClientWithServiceAccount;
