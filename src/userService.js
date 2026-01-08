/**
 * 用户服务模块
 * 调用 Google Admin SDK API 创建用户
 */

/**
 * 延迟指定毫秒数
 * @param {number} ms - 毫秒数
 */
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 创建单个用户
 * @param {admin_directory_v1.Admin} admin - Admin SDK 客户端
 * @param {Object} userData - 用户数据
 * @param {number} maxRetries - 最大重试次数
 * @returns {Promise<{ success: boolean, email: string, error?: string }>}
 */
export async function createUser(admin, userData, maxRetries = 3) {
    let lastError;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const response = await admin.users.insert({
                requestBody: userData
            });

            return {
                success: true,
                email: userData.primaryEmail,
                userId: response.data.id
            };
        } catch (error) {
            lastError = error;

            // 如果是 503 (配额超限) 或 429 (请求过多)，执行指数退避重试
            if (error.code === 503 || error.code === 429) {
                const backoffTime = Math.pow(2, attempt) * 1000; // 2s, 4s, 8s...
                console.log(`  ⏳ API 限流，${backoffTime / 1000}秒后重试 (${attempt}/${maxRetries})...`);
                await delay(backoffTime);
                continue;
            }

            // 其他错误不重试
            break;
        }
    }

    // 解析错误信息
    const errorMessage = lastError.response?.data?.error?.message
        || lastError.message
        || '未知错误';

    return {
        success: false,
        email: userData.primaryEmail,
        error: errorMessage
    };
}

/**
 * 批量创建用户（并发模式）
 * @param {admin_directory_v1.Admin} admin - Admin SDK 客户端
 * @param {Array<Object>} users - 用户数据数组
 * @param {Object} options - 选项
 * @param {boolean} options.dryRun - 是否为模拟运行
 * @param {number} options.concurrency - 并发数（默认 5）
 * @param {Function} options.onProgress - 进度回调
 * @returns {Promise<{ success: number, failed: number, results: Array }>}
 */
export async function createUsersInBulk(admin, users, options = {}) {
    const { dryRun = false, concurrency = 5, onProgress } = options;
    const results = new Array(users.length);
    let successCount = 0;
    let failedCount = 0;
    let completedCount = 0;

    // 并发处理：使用 Promise 池模式
    const processUser = async (index) => {
        const user = users[index];

        let result;
        if (dryRun) {
            result = {
                success: true,
                email: user.primaryEmail,
                dryRun: true
            };
            successCount++;
        } else {
            result = await createUser(admin, user);
            if (result.success) {
                successCount++;
            } else {
                failedCount++;
            }
        }

        results[index] = result;
        completedCount++;

        // 进度回调
        if (onProgress) {
            onProgress(completedCount, users.length, user.primaryEmail);
        }
    };

    // 并发池：限制同时运行的 Promise 数量
    const pool = [];
    for (let i = 0; i < users.length; i++) {
        const promise = processUser(i).then(() => {
            pool.splice(pool.indexOf(promise), 1);
        });
        pool.push(promise);

        // 达到并发上限时，等待其中一个完成
        if (pool.length >= concurrency) {
            await Promise.race(pool);
        }
    }

    // 等待剩余任务完成
    await Promise.all(pool);

    return {
        success: successCount,
        failed: failedCount,
        total: users.length,
        results
    };
}

/**
 * 检查用户是否已存在
 * @param {admin_directory_v1.Admin} admin - Admin SDK 客户端
 * @param {string} email - 用户邮箱
 * @returns {Promise<boolean>}
 */
export async function checkUserExists(admin, email) {
    try {
        await admin.users.get({ userKey: email });
        return true;
    } catch (error) {
        if (error.code === 404) {
            return false;
        }
        throw error;
    }
}

/**
 * 删除单个用户
 * @param {admin_directory_v1.Admin} admin - Admin SDK 客户端
 * @param {string} email - 用户邮箱
 * @param {number} maxRetries - 最大重试次数
 * @returns {Promise<{ success: boolean, email: string, error?: string }>}
 */
export async function deleteUser(admin, email, maxRetries = 3) {
    let lastError;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            await admin.users.delete({ userKey: email });

            return {
                success: true,
                email
            };
        } catch (error) {
            lastError = error;

            // 用户不存在
            if (error.code === 404) {
                return {
                    success: false,
                    email,
                    error: '用户不存在'
                };
            }

            // 如果是 503 (配额超限) 或 429 (请求过多)，执行指数退避重试
            if (error.code === 503 || error.code === 429) {
                const backoffTime = Math.pow(2, attempt) * 1000; // 2s, 4s, 8s...
                console.log(`  ⏳ API 限流，${backoffTime / 1000}秒后重试 (${attempt}/${maxRetries})...`);
                await delay(backoffTime);
                continue;
            }

            // 其他错误不重试
            break;
        }
    }

    // 解析错误信息
    const errorMessage = lastError.response?.data?.error?.message
        || lastError.message
        || '未知错误';

    return {
        success: false,
        email,
        error: errorMessage
    };
}

/**
 * 批量删除用户（并发模式）
 * @param {admin_directory_v1.Admin} admin - Admin SDK 客户端
 * @param {Array<string>} emails - 用户邮箱数组
 * @param {Object} options - 选项
 * @param {boolean} options.dryRun - 是否为模拟运行
 * @param {number} options.concurrency - 并发数（默认 5）
 * @param {Function} options.onProgress - 进度回调
 * @returns {Promise<{ success: number, failed: number, results: Array }>}
 */
export async function deleteUsersInBulk(admin, emails, options = {}) {
    const { dryRun = false, concurrency = 5, onProgress } = options;
    const results = new Array(emails.length);
    let successCount = 0;
    let failedCount = 0;
    let completedCount = 0;

    // 并发处理：使用 Promise 池模式
    const processEmail = async (index) => {
        const email = emails[index];

        let result;
        if (dryRun) {
            result = {
                success: true,
                email,
                dryRun: true
            };
            successCount++;
        } else {
            result = await deleteUser(admin, email);
            if (result.success) {
                successCount++;
            } else {
                failedCount++;
            }
        }

        results[index] = result;
        completedCount++;

        // 进度回调
        if (onProgress) {
            onProgress(completedCount, emails.length, email);
        }
    };

    // 并发池：限制同时运行的 Promise 数量
    const pool = [];
    for (let i = 0; i < emails.length; i++) {
        const promise = processEmail(i).then(() => {
            pool.splice(pool.indexOf(promise), 1);
        });
        pool.push(promise);

        // 达到并发上限时，等待其中一个完成
        if (pool.length >= concurrency) {
            await Promise.race(pool);
        }
    }

    // 等待剩余任务完成
    await Promise.all(pool);

    return {
        success: successCount,
        failed: failedCount,
        total: emails.length,
        results
    };
}
