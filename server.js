// 載入必要的模組
const express = require('express');
const http = require('http');
const ws = require('ws');
const dotenv = require('dotenv');
const path = require('path');
const https = require('https');

// 載入環境變數設定
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// 啟用靜態檔案伺服器以讀取前端資源
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// 儲存監控任務的記憶體陣列
// 格式：id, deptCode, deptName, roomName, doctorName, targetNumber, alertThreshold, currentSeq, status, lastUpdated, approachingAlertSent, arrivedAlertSent, completed, tickSpeed, elapsedSeconds
let monitors = [];

// 定義通用的部門與科別對照表
const DEPARTMENTS = {
    'CARD': '心臟內科 (Cardiology)',
    'NEURO': '神經外科 (Neurosurgery)',
    'GERI': '高齡醫學科 (Geriatrics)',
    'PHARM': '調劑藥局 (Pharmacy Counter)'
};

// 定義各科別預設的診間/櫃檯清單與人員 (使用高醫真實門診醫師名單)
const CLINICS_MAPPING = {
    'CARD': [
        { roomName: '心臟內科 1 診', doctorName: '許栢超 主治醫師' },
        { roomName: '心臟內科 2 診', doctorName: '林宗憲 主治醫師' },
        { roomName: '心臟內科 3 診', doctorName: '朱俊源 主治醫師' }
    ],
    'NEURO': [
        { roomName: '神經外科 1 診', doctorName: '劉安祥 主治醫師' },
        { roomName: '神經外科 2 診', doctorName: '關皚麗 主治醫師' },
        { roomName: '神經外科 3 診', doctorName: '林志隆 主治醫師' }
    ],
    'GERI': [
        { roomName: '高齡醫學科 1 診', doctorName: '方姿蓉 主治醫師' },
        { roomName: '高齡醫學科 2 診', doctorName: '謝正芳 主治醫師' },
        { roomName: '高齡醫學科 3 診', doctorName: '陳俊昌 主治醫師' }
    ],
    'PHARM': [
        { roomName: '1 號領藥窗口', doctorName: '林藥師' },
        { roomName: '2 號領藥窗口', doctorName: '張藥師' }
    ]
};

// 建立 HTTP 伺服器並與 Express 結合
const server = http.createServer(app);

// 建立 WebSocket 伺服器，綁定於同一個埠口上的 /ws 路徑
const wss = new ws.Server({ noServer: true });

// 處理 HTTP 升級為 WebSocket 連線的請求
server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url, `http://${request.headers.host}`).pathname;
    if (pathname === '/ws') {
        wss.handleUpgrade(request, socket, head, (ws) => {
            wss.emit('connection', ws, request);
        });
    } else {
        socket.destroy();
    }
});

// 向所有已連線的 WebSocket 用戶端廣播資料
function broadcast(messageObj) {
    const rawData = JSON.stringify(messageObj);
    wss.clients.forEach(client => {
        if (client.readyState === ws.OPEN) {
            client.send(rawData);
        }
    });
}

// 系統事件日誌記錄，並廣播給前端日誌面板顯示
function logSystemEvent(category, content) {
    const timeStr = new Date().toLocaleTimeString('zh-TW', { hour12: false });
    console.log(`[${timeStr}] [${category}] ${content}`);
    broadcast({
        type: 'log',
        data: {
            timestamp: timeStr,
            category: category,
            content: content
        }
    });
}

// 輔助函式：發送 Discord Webhook 通知
function sendDiscordNotification(message) {
    const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
    if (!webhookUrl) return;

    const payload = JSON.stringify({ content: message });
    const parsedUrl = new URL(webhookUrl);

    const options = {
        hostname: parsedUrl.hostname,
        path: parsedUrl.pathname + parsedUrl.search,
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload)
        }
    };

    const req = https.request(options, (res) => {
        res.resume(); // 釋放 socket 資源防止連線殘留與洩漏
    });

    req.on('error', (err) => {
        console.error('Discord 通知發送失敗:', err.message);
    });

    req.write(payload);
    req.end();
}

// 輔助函式：發送 Telegram Bot 通知
function sendTelegramNotification(message) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) return;

    const payload = JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'Markdown'
    });

    const options = {
        hostname: 'api.telegram.org',
        path: `/bot${token}/sendMessage`,
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload)
        }
    };

    const req = https.request(options, (res) => {
        res.resume(); // 釋放回應串流以關閉 Socket
    });

    req.on('error', (err) => {
        console.error('Telegram 通知發送失敗:', err.message);
    });

    req.write(payload);
    req.end();
}

// 觸發警報通知（Discord, Telegram 以及瀏覽器 WebSockets 警報）
function triggerAlert(monitor, alertType, description) {
    const timeStr = new Date().toLocaleTimeString('zh-TW', { hour12: false });
    const fullMessage = `🔔 *[監控看板叫號通知]* 🔔\n\n📌 *部門*: ${monitor.deptName}\n🏢 *位置/櫃檯*: ${monitor.roomName} (${monitor.doctorName})\n🔢 *目標號碼*: ${monitor.targetNumber} 號\n📈 *目前叫號*: ${monitor.currentSeq} 號\n📢 *狀態*: ${description}\n⏰ *時間*: ${timeStr}`;
    
    // 發送外部 Webhook 管道
    sendDiscordNotification(fullMessage);
    sendTelegramNotification(fullMessage);
    
    // 透過 WebSockets 發送通知至前端播放音效與彈出瀏覽器提醒
    broadcast({
        type: 'alert',
        data: {
            id: monitor.id,
            title: alertType,
            description: description
        }
    });

    logSystemEvent('Alert', `已發送警報：${alertType} - ${description}`);
}

// 更新單一監控任務的狀態與警報判定邏輯
function evaluateMonitorState(monitor) {
    const formattedTime = new Date().toLocaleTimeString('zh-TW', { hour12: false });
    monitor.lastUpdated = formattedTime;

    const currentVal = monitor.currentSeq;
    const targetVal = monitor.targetNumber;
    const threshold = monitor.alertThreshold;

    const diff = targetVal - currentVal;

    if (currentVal === targetVal) {
        monitor.status = '已到號';
        if (!monitor.arrivedAlertSent) {
            triggerAlert(monitor, '已到號', `目標號碼 ${targetVal} 號已就緒！請立即前往 ${monitor.roomName} 辦理。`);
            monitor.arrivedAlertSent = true;
        }
    } else if (diff > 0 && diff <= threshold) {
        monitor.status = '即將到號';
        if (!monitor.approachingAlertSent) {
            triggerAlert(monitor, '即將到號', `目前叫號已至 ${currentVal} 號，距離目標號碼剩餘 ${diff} 人，請準備前往。`);
            monitor.approachingAlertSent = true;
        }
    } else if (currentVal > targetVal) {
        monitor.status = '已過號';
        // 若過號大於 5 號則將該任務標記為完成
        if (currentVal >= targetVal + 5) {
            monitor.completed = true;
            monitor.status = '已歸檔';
            logSystemEvent('Monitor', `任務 [${monitor.roomName}] 已過號超過 5 人，系統自動封存歸檔。`);
        }
    } else {
        monitor.status = '排隊中';
    }
}

// 每秒執行的後端模擬進度引擎
setInterval(() => {
    let hasUpdates = false;

    monitors.forEach(monitor => {
        if (monitor.completed || monitor.tickSpeed === 'manual') return;

        // 累加秒數計時
        monitor.elapsedSeconds = (monitor.elapsedSeconds || 0) + 1;
        
        let intervalLimit = 10; // 預設 normal 速度為 10 秒
        if (monitor.tickSpeed === 'slow') {
            intervalLimit = 20;
        } else if (monitor.tickSpeed === 'fast') {
            intervalLimit = 5;
        }

        if (monitor.elapsedSeconds >= intervalLimit) {
            monitor.elapsedSeconds = 0;
            // 隨機跳 1 ~ 2 號以模擬叫號真實性
            const step = Math.floor(Math.random() * 2) + 1;
            monitor.currentSeq += step;
            
            logSystemEvent('Simulation', `櫃檯 [${monitor.roomName}] 叫號遞增為 ${monitor.currentSeq} 號 (+${step})`);
            evaluateMonitorState(monitor);
            hasUpdates = true;
        }
    });

    if (hasUpdates) {
        broadcast({
            type: 'monitors',
            data: monitors
        });
    }
}, 1000);

// WebSocket 連線與訊息處理主邏輯
wss.on('connection', (wsClient) => {
    // 發送系統記錄
    logSystemEvent('System', '新的客戶端已建立 WebSocket 連線');

    // 首次連線立即同步目前的監控清單
    wsClient.send(JSON.stringify({
        type: 'monitors',
        data: monitors
    }));

    // 處理客戶端傳送來的訊息
    wsClient.on('message', (message) => {
        try {
            const payload = JSON.parse(message);
            
            switch (payload.action) {
                // 用戶端的心跳檢測，原封不動回傳以計算延遲時間 (RTT)
                case 'ping':
                    wsClient.send(JSON.stringify({
                        type: 'pong',
                        timestamp: payload.timestamp
                    }));
                    break;

                // 新增監控任務
                case 'add_monitor': {
                    const { deptCode, roomName, doctorName, targetNumber, alertThreshold, tickSpeed } = payload.data;
                    
                    // 防呆驗證
                    if (!deptCode || !roomName || !targetNumber) {
                        wsClient.send(JSON.stringify({
                            type: 'error',
                            message: '欄位填寫不完整，請檢查參數'
                        }));
                        return;
                    }

                    const parsedTargetNumber = parseInt(targetNumber);
                    const parsedAlertThreshold = parseInt(alertThreshold) || 3;

                    if (isNaN(parsedTargetNumber) || parsedTargetNumber <= 0 || isNaN(parsedAlertThreshold) || parsedAlertThreshold <= 0) {
                        wsClient.send(JSON.stringify({
                            type: 'error',
                            message: '號碼與提醒門檻必須是正整數'
                        }));
                        return;
                    }

                    const id = Date.now().toString();
                    const formattedTime = new Date().toLocaleTimeString('zh-TW', { hour12: false });

                    const newMonitor = {
                        id,
                        deptCode,
                        deptName: DEPARTMENTS[deptCode] || '未知部門',
                        roomName: roomName.trim(),
                        doctorName: (doctorName || '').trim() || '工作人員',
                        targetNumber: parsedTargetNumber,
                        alertThreshold: parsedAlertThreshold,
                        currentSeq: 1, // 起始叫號
                        status: '排隊中',
                        lastUpdated: formattedTime,
                        approachingAlertSent: false,
                        arrivedAlertSent: false,
                        completed: false,
                        tickSpeed: tickSpeed || 'normal',
                        elapsedSeconds: 0
                    };

                    // 檢查初始狀態
                    evaluateMonitorState(newMonitor);
                    monitors.push(newMonitor);

                    logSystemEvent('Monitor', `新增監控任務：${newMonitor.deptName} - ${newMonitor.roomName} (目標：${newMonitor.targetNumber} 號)`);
                    
                    // 廣播最新清單
                    broadcast({
                        type: 'monitors',
                        data: monitors
                    });
                    break;
                }

                // 移除監控任務
                case 'delete_monitor': {
                    const { id } = payload.data;
                    const index = monitors.findIndex(m => m.id === id);
                    if (index !== -1) {
                        const removed = monitors.splice(index, 1)[0];
                        logSystemEvent('Monitor', `移除監控任務：${removed.roomName} (ID: ${id})`);
                        broadcast({
                            type: 'monitors',
                            data: monitors
                        });
                    }
                    break;
                }

                // 手動叫號跳號 (支援遞增與遞減)
                case 'tick_monitor': {
                    const { id, direction } = payload.data;
                    const monitor = monitors.find(m => m.id === id);
                    if (monitor) {
                        let currentVal = monitor.currentSeq;
                        if (direction === 'up') {
                            currentVal++;
                        } else if (direction === 'down' && currentVal > 1) {
                            currentVal--;
                        }
                        monitor.currentSeq = currentVal;
                        
                        // 重設已發送警報狀態，以便使用者在手動調號時可重新觸發測試
                        if (currentVal < monitor.targetNumber - monitor.alertThreshold) {
                            monitor.approachingAlertSent = false;
                        }
                        if (currentVal < monitor.targetNumber) {
                            monitor.arrivedAlertSent = false;
                        }
                        
                        logSystemEvent('Simulation', `手動調整 [${monitor.roomName}] 叫號為 ${monitor.currentSeq} 號`);
                        evaluateMonitorState(monitor);
                        broadcast({
                            type: 'monitors',
                            data: monitors
                        });
                    }
                    break;
                }

                // 變更模擬速度
                case 'update_speed': {
                    const { id, speed } = payload.data;
                    const monitor = monitors.find(m => m.id === id);
                    if (monitor) {
                        monitor.tickSpeed = speed;
                        monitor.elapsedSeconds = 0;
                        logSystemEvent('Simulation', `更新 [${monitor.roomName}] 模擬前進速度為: ${speed}`);
                        broadcast({
                            type: 'monitors',
                            data: monitors
                        });
                    }
                    break;
                }

                // 測試通知管道
                case 'test_notification': {
                    logSystemEvent('System', '用戶端觸發了測試通知廣播');
                    const timeStr = new Date().toLocaleTimeString('zh-TW', { hour12: false });
                    const testMessage = `📢 *[系統通知測試]* 📢\n這是一則連線測試訊息，代表您的 Webhook 通知設定運作正常！\n⏰ 測試時間: ${timeStr}`;
                    
                    sendDiscordNotification(testMessage);
                    sendTelegramNotification(testMessage);

                    wsClient.send(JSON.stringify({
                        type: 'alert',
                        data: {
                            id: 'test',
                            title: '系統測試通知',
                            description: '即時通知與音效頻道連線測試成功！'
                        }
                    }));
                    break;
                }

                default:
                    console.warn(`未知的 Action 類型: ${payload.action}`);
            }
        } catch (err) {
            console.error('處理 WebSocket 訊息錯誤:', err.message);
        }
    });

    // 處理連線關閉
    wsClient.on('close', () => {
        logSystemEvent('System', '客戶端中斷 WebSocket 連線');
    });
});

// RESTful API 路由 (僅保留給部門與診間對照表靜態載入)
app.get('/api/depts', (req, res) => {
    res.json(DEPARTMENTS);
});

app.get('/api/clinics', (req, res) => {
    const { deptCode } = req.query;
    if (!deptCode) {
        return res.status(400).json({ error: '請提供 deptCode 參數' });
    }
    const clinics = CLINICS_MAPPING[deptCode] || [];
    res.json(clinics);
});

// 啟動伺服器
server.listen(PORT, () => {
    console.log(`==================================================`);
    console.log(` 實時隊列進度監控看板 (Queue Monitor) 後端啟動成功！`);
    console.log(` 本地網址: http://localhost:${PORT}`);
    console.log(` WebSocket 路徑: ws://localhost:${PORT}/ws`);
    console.log(`==================================================`);
});
