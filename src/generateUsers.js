/**
 * 自动生成随机用户数据模块
 * 每次生成唯一的用户信息
 */

import 'dotenv/config';
import { writeFileSync, readFileSync, existsSync } from 'fs';
import { randomBytes, randomInt } from 'crypto';

// 常见名字列表
const FIRST_NAMES = [
    'James', 'John', 'Robert', 'Michael', 'William', 'David', 'Richard', 'Joseph', 'Thomas', 'Charles',
    'Mary', 'Patricia', 'Jennifer', 'Linda', 'Elizabeth', 'Barbara', 'Susan', 'Jessica', 'Sarah', 'Karen',
    'Andrew', 'Daniel', 'Matthew', 'Anthony', 'Mark', 'Donald', 'Steven', 'Paul', 'Kevin', 'Brian',
    'Nancy', 'Betty', 'Margaret', 'Sandra', 'Ashley', 'Dorothy', 'Kimberly', 'Emily', 'Donna', 'Michelle',
    'Alex', 'Chris', 'Taylor', 'Jordan', 'Morgan', 'Casey', 'Riley', 'Quinn', 'Avery', 'Cameron'
];

const LAST_NAMES = [
    'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez',
    'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin',
    'Lee', 'Perez', 'Thompson', 'White', 'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis', 'Robinson',
    'Walker', 'Young', 'Allen', 'King', 'Wright', 'Scott', 'Torres', 'Nguyen', 'Hill', 'Flores',
    'Green', 'Adams', 'Nelson', 'Baker', 'Hall', 'Rivera', 'Campbell', 'Mitchell', 'Carter', 'Roberts'
];

const DEPARTMENTS = [
    'Engineering', 'Marketing', 'Sales', 'Human Resources', 'Finance',
    'Operations', 'IT Support', 'Customer Service', 'Research', 'Legal'
];

const TITLES = [
    'Manager', 'Engineer', 'Analyst', 'Specialist', 'Coordinator',
    'Director', 'Associate', 'Lead', 'Senior', 'Administrator'
];

// 默认只使用根组织单位，避免 OU 不存在的错误
const ORG_UNITS = ['/'];

/**
 * 生成安全的随机密码
 * @param {number} length - 密码长度
 * @returns {string} 随机密码
 */
function generatePassword(length = 12) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
    let password = '';
    const bytes = randomBytes(length);
    for (let i = 0; i < length; i++) {
        password += chars[bytes[i] % chars.length];
    }
    return password;
}

/**
 * 生成唯一的用户名后缀
 * @returns {string} 唯一后缀
 */
function generateUniqueSuffix() {
    const timestamp = Date.now().toString(36);
    const random = randomBytes(3).toString('hex');
    return `${timestamp}${random}`;
}

/**
 * 随机选择数组中的元素
 * @param {Array} arr - 数组
 * @returns {*} 随机元素
 */
function randomChoice(arr) {
    return arr[randomInt(arr.length)];
}

/**
 * 生成随机电话号码
 * @returns {string} 电话号码
 */
function generatePhone() {
    const areaCode = randomInt(100, 999);
    const prefix = randomInt(100, 999);
    const line = randomInt(1000, 9999);
    return `+1-${areaCode}-${prefix}-${line}`;
}

/**
 * 生成随机用户数据
 * @param {Object} options - 配置选项
 * @param {number} options.count - 生成用户数量
 * @param {string} options.domain - 邮箱域名
 * @param {string} options.recoveryEmail - 辅助邮箱（用于接收登录说明）
 * @returns {Array<Object>} 用户数据数组
 */
// 默认统一密码
const DEFAULT_PASSWORD = 'Welcome@2026';

export function generateRandomUsers(options = {}) {
    const {
        count = 5,
        domain = 'example.com',
        password = DEFAULT_PASSWORD,
        recoveryEmail = ''  // 辅助邮箱，用于接收系统发送的登录说明
    } = options;

    const users = [];
    const usedEmails = new Set();

    for (let i = 0; i < count; i++) {
        const firstName = randomChoice(FIRST_NAMES);
        const lastName = randomChoice(LAST_NAMES);
        const suffix = generateUniqueSuffix();

        // 生成唯一邮箱
        let email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${suffix}@${domain}`;

        // 确保邮箱唯一
        while (usedEmails.has(email)) {
            const newSuffix = generateUniqueSuffix();
            email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${newSuffix}@${domain}`;
        }
        usedEmails.add(email);

        const user = {
            firstName,
            lastName,
            email,
            password: password, // 统一密码
            recoveryEmail: recoveryEmail, // 辅助邮箱，用于接收登录说明
            orgUnitPath: randomChoice(ORG_UNITS),
            phone: generatePhone(),
            department: randomChoice(DEPARTMENTS),
            title: randomChoice(TITLES)
        };

        users.push(user);
    }

    return users;
}

/**
 * 将用户数据写入 CSV 文件
 * @param {Array<Object>} users - 用户数据数组
 * @param {string} filePath - 输出文件路径
 */
export function writeUsersToCSV(users, filePath) {
    // CSV 表头（包含辅助邮箱用于接收登录说明）
    const headers = ['firstName', 'lastName', 'email', 'password', 'recoveryEmail', 'orgUnitPath', 'phone', 'department', 'title'];

    // 构建 CSV 内容
    const lines = [headers.join(',')];

    for (const user of users) {
        const row = headers.map(h => {
            const value = user[h] || '';
            // 如果值包含逗号或引号，需要用引号包裹
            if (value.includes(',') || value.includes('"') || value.includes('\n')) {
                return `"${value.replace(/"/g, '""')}"`;
            }
            return value;
        });
        lines.push(row.join(','));
    }

    writeFileSync(filePath, lines.join('\n'), 'utf8');
}

/**
 * 自动生成 users.csv 文件
 * @param {Object} options - 配置选项
 * @param {string} options.outputPath - 输出文件路径
 * @param {number} options.count - 生成用户数量
 * @param {string} options.domain - 邮箱域名
 * @returns {Array<Object>} 生成的用户数据
 */
export function autoGenerateUsersCSV(options = {}) {
    const {
        outputPath = './users.csv',
        count = 5,
        domain = 'example.com',
        password = process.env.DEFAULT_PASSWORD || DEFAULT_PASSWORD,
        recoveryEmail = process.env.RECOVERY_EMAIL || ''  // 辅助邮箱
    } = options;

    console.log(`\n🎲 正在自动生成 ${count} 个随机用户...`);
    console.log(`🔐 统一密码: ${password}`);

    const users = generateRandomUsers({ count, domain, password, recoveryEmail });
    writeUsersToCSV(users, outputPath);

    console.log(`✅ 已生成用户数据文件: ${outputPath}`);
    console.log('\n📋 生成的用户列表:');
    users.forEach((user, index) => {
        console.log(`   ${index + 1}. ${user.firstName} ${user.lastName} <${user.email}>`);
    });
    console.log('');

    return users;
}

// 如果直接运行此脚本
if (process.argv[1]?.includes('generateUsers.js')) {
    const count = parseInt(process.argv[2]) || 5;
    const domain = process.argv[3] || process.env.USER_DOMAIN || 'example.com';

    console.log('\n╔══════════════════════════════════════════════════════════════╗');
    console.log('║           随机用户数据生成器                                    ║');
    console.log('╚══════════════════════════════════════════════════════════════╝');

    autoGenerateUsersCSV({
        outputPath: './users.csv',
        count,
        domain
    });

    console.log('💡 提示: node src/generateUsers.js [数量] [域名]');
}
