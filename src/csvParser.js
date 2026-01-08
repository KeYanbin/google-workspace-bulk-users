/**
 * CSV 解析模块
 * 读取并验证用户数据 CSV 文件
 */

import { readFileSync } from 'fs';
import { parse } from 'csv-parse/sync';

// 必填字段
const REQUIRED_FIELDS = ['firstName', 'lastName', 'email', 'password'];

/**
 * 解析 CSV 文件并返回用户对象数组
 * @param {string} csvPath - CSV 文件路径
 * @returns {Array<Object>} 用户对象数组
 */
export function parseUsersCSV(csvPath) {
    // 读取 CSV 文件
    const csvContent = readFileSync(csvPath, 'utf8');

    // 解析 CSV，自动使用第一行作为字段名
    const records = parse(csvContent, {
        columns: true,           // 使用第一行作为列名
        skip_empty_lines: true,  // 跳过空行
        trim: true               // 去除空白字符
    });

    // 验证并转换数据
    const users = records.map((record, index) => {
        const lineNumber = index + 2; // +2 因为有表头行，且从1开始计数

        // 检查必填字段
        for (const field of REQUIRED_FIELDS) {
            if (!record[field] || record[field].trim() === '') {
                throw new Error(`第 ${lineNumber} 行缺少必填字段: ${field}`);
            }
        }

        // 验证邮箱格式
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(record.email)) {
            throw new Error(`第 ${lineNumber} 行邮箱格式无效: ${record.email}`);
        }

        // 验证密码长度 (Google 要求 8-100 字符)
        if (record.password.length < 8 || record.password.length > 100) {
            throw new Error(`第 ${lineNumber} 行密码长度必须在 8-100 个字符之间`);
        }

        // 转换为 Google Admin API 格式
        return {
            primaryEmail: record.email.trim(),
            name: {
                givenName: record.firstName.trim(),
                familyName: record.lastName.trim()
            },
            password: record.password,
            changePasswordAtNextLogin: true, // 首次登录强制改密码
            recoveryEmail: record.recoveryEmail?.trim() || undefined,  // 辅助邮箱，用于接收登录说明
            orgUnitPath: record.orgUnitPath?.trim() || '/',
            phones: record.phone ? [{
                value: record.phone.trim(),
                type: 'work'
            }] : undefined,
            organizations: (record.department || record.title) ? [{
                department: record.department?.trim(),
                title: record.title?.trim(),
                primary: true
            }] : undefined
        };
    });

    return users;
}

/**
 * 验证 CSV 文件格式（不创建用户）
 * @param {string} csvPath - CSV 文件路径
 * @returns {{ valid: boolean, users: Array, errors: Array }}
 */
export function validateCSV(csvPath) {
    const errors = [];
    let users = [];

    try {
        users = parseUsersCSV(csvPath);
    } catch (error) {
        errors.push(error.message);
    }

    return {
        valid: errors.length === 0,
        users,
        errors
    };
}

/**
 * 解析删除用邮箱列表 CSV 文件
 * @param {string} csvPath - CSV 文件路径
 * @returns {Array<string>} 邮箱数组
 */
export function parseDeleteUsersCSV(csvPath) {
    // 读取 CSV 文件
    const csvContent = readFileSync(csvPath, 'utf8');

    // 解析 CSV，自动使用第一行作为字段名
    const records = parse(csvContent, {
        columns: true,           // 使用第一行作为列名
        skip_empty_lines: true,  // 跳过空行
        trim: true               // 去除空白字符
    });

    // 验证邮箱格式
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const emails = records.map((record, index) => {
        const lineNumber = index + 2; // +2 因为有表头行，且从1开始计数

        // 检查 email 字段
        if (!record.email || record.email.trim() === '') {
            throw new Error(`第 ${lineNumber} 行缺少 email 字段`);
        }

        const email = record.email.trim();

        // 验证邮箱格式
        if (!emailRegex.test(email)) {
            throw new Error(`第 ${lineNumber} 行邮箱格式无效: ${email}`);
        }

        return email;
    });

    return emails;
}

/**
 * 验证删除用 CSV 文件格式
 * @param {string} csvPath - CSV 文件路径
 * @returns {{ valid: boolean, emails: Array<string>, errors: Array }}
 */
export function validateDeleteCSV(csvPath) {
    const errors = [];
    let emails = [];

    try {
        emails = parseDeleteUsersCSV(csvPath);
    } catch (error) {
        errors.push(error.message);
    }

    return {
        valid: errors.length === 0,
        emails,
        errors
    };
}

