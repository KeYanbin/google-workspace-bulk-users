/**
 * Google Workspace 批量删除用户工具
 * 主入口文件
 */

import 'dotenv/config';
import ora from 'ora';
import { existsSync } from 'fs';
import { createAdminClientWithOAuth, createAdminClientWithServiceAccount } from './auth.js';
import { validateCSV } from './csvParser.js';
import { deleteUsersInBulk } from './userService.js';

// 解析命令行参数
const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const showHelp = args.includes('--help') || args.includes('-h');

// 帮助信息
if (showHelp) {
    console.log(`
╔══════════════════════════════════════════════════════════════╗
║      Google Workspace 批量删除用户工具                         ║
╚══════════════════════════════════════════════════════════════╝

使用方法:
  node src/delete.js [选项]

选项:
  --dry-run    模拟运行，仅验证数据不实际删除用户
  --help, -h   显示帮助信息

认证方式:
  1. OAuth 用户凭据 (推荐): 
     - 设置 AUTH_TYPE=oauth
     - 首次运行需在浏览器中授权登录

  2. 服务账号:
     - 设置 AUTH_TYPE=service_account
     - 需要配置域范围委托

环境变量 (.env):
  AUTH_TYPE                       认证类型: oauth 或 service_account
  GOOGLE_APPLICATION_CREDENTIALS  凭据文件路径
  ADMIN_EMAIL                     管理员邮箱 (仅服务账号需要)
  USERS_CSV_PATH                  用户数据 CSV 文件路径 (默认 ./users.csv)

示例:
  # 模拟运行
  npm run delete:dry-run

  # 实际删除用户
  npm run delete

⚠️  警告：此操作将永久删除用户账号，请谨慎使用！
`);
    process.exit(0);
}

// 主函数
async function main() {
    console.log('\n╔══════════════════════════════════════════════════════════════╗');
    console.log('║      Google Workspace 批量删除用户工具                         ║');
    console.log('╚══════════════════════════════════════════════════════════════╝\n');

    if (isDryRun) {
        console.log('🔔 模拟运行模式 - 不会实际删除用户\n');
    } else {
        console.log('⚠️  警告：此操作将永久删除用户账号！\n');
    }

    // ========== 1. 检查配置 ==========
    const spinner = ora('检查配置...').start();

    const authType = process.env.AUTH_TYPE || 'oauth';
    const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || './credentials.json';
    const adminEmail = process.env.ADMIN_EMAIL;
    const csvPath = process.env.USERS_CSV_PATH || './users.csv';

    // 检查凭据文件
    if (!existsSync(credentialsPath)) {
        spinner.fail(`凭据文件不存在: ${credentialsPath}`);
        console.log('\n请从 Google Cloud Console 下载 OAuth 客户端凭据文件。');
        console.log('步骤: API 和服务 → 凭据 → 创建凭据 → OAuth 客户端 ID');
        console.log('类型选择: 桌面应用\n');
        process.exit(1);
    }

    // 如果是服务账号模式，检查管理员邮箱
    if (authType === 'service_account' && !adminEmail) {
        spinner.fail('服务账号模式需要设置 ADMIN_EMAIL 环境变量');
        process.exit(1);
    }

    // 检查 CSV 文件
    if (!existsSync(csvPath)) {
        spinner.fail(`用户数据文件不存在: ${csvPath}`);
        console.log('\n请创建用户数据 CSV 文件。');
        console.log('参考 users.csv 模板格式。\n');
        process.exit(1);
    }

    spinner.succeed(`配置检查完成 (认证方式: ${authType === 'oauth' ? 'OAuth 用户凭据' : '服务账号'})`);

    // ========== 2. 验证 CSV ==========
    spinner.start('验证 CSV 文件...');

    const validation = validateCSV(csvPath);
    if (!validation.valid) {
        spinner.fail('CSV 文件验证失败');
        console.log('\n错误:');
        validation.errors.forEach(err => console.log(`  ❌ ${err}`));
        process.exit(1);
    }

    // 从用户数据中提取邮箱列表
    const emails = validation.users.map(u => u.primaryEmail);

    spinner.succeed(`CSV 验证通过，共 ${emails.length} 个用户待删除`);

    // ========== 3. 确认操作 ==========
    if (!isDryRun) {
        console.log('\n📋 即将删除以下用户:');
        emails.slice(0, 5).forEach(email => console.log(`   - ${email}`));
        if (emails.length > 5) {
            console.log(`   ... 还有 ${emails.length - 5} 个用户`);
        }
        console.log('');
    }

    // ========== 4. 认证 ==========
    spinner.start('连接 Google Admin SDK...');
    spinner.stop(); // 先停止 spinner，因为 OAuth 需要用户交互

    let admin;
    try {
        if (authType === 'oauth') {
            admin = await createAdminClientWithOAuth(credentialsPath);
        } else {
            admin = await createAdminClientWithServiceAccount(credentialsPath, adminEmail);
        }
        console.log('✅ 认证成功\n');
    } catch (error) {
        console.log('❌ 认证失败');
        console.log(`\n错误: ${error.message}\n`);
        process.exit(1);
    }

    // ========== 5. 删除用户 ==========
    console.log('开始删除用户...\n');

    const startTime = Date.now();

    const result = await deleteUsersInBulk(admin, emails, {
        dryRun: isDryRun,
        onProgress: (current, total, email) => {
            const percent = Math.round((current / total) * 100);
            process.stdout.write(`\r  [${current}/${total}] (${percent}%) 处理中: ${email}        `);
        }
    });

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    // ========== 6. 输出结果 ==========
    console.log('\n\n════════════════════════════════════════════════════════════════');
    console.log('                           执行结果                              ');
    console.log('════════════════════════════════════════════════════════════════\n');

    console.log(`  总数:     ${result.total}`);
    console.log(`  成功:     ${result.success} ✅`);
    console.log(`  失败:     ${result.failed} ❌`);
    console.log(`  耗时:     ${elapsed} 秒`);

    if (isDryRun) {
        console.log('\n  📋 模拟运行完成，未实际删除用户');
    }

    // 输出失败详情
    const failures = result.results.filter(r => !r.success);
    if (failures.length > 0) {
        console.log('\n失败详情:');
        failures.forEach(f => {
            console.log(`  ❌ ${f.email}: ${f.error}`);
        });
    }

    console.log('\n════════════════════════════════════════════════════════════════\n');

    process.exit(result.failed > 0 ? 1 : 0);
}

// 运行
main().catch(error => {
    console.error('\n致命错误:', error.message);
    process.exit(1);
});
