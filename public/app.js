// 前端主應用程式邏輯
document.addEventListener('DOMContentLoaded', () => {
    // 獲取 DOM 元素
    const deptSelect = document.getElementById('deptSelect');
    const roomSelect = document.getElementById('roomSelect');
    const customRoomGroup = document.getElementById('customRoomGroup');
    const roomInput = document.getElementById('roomInput');
    const doctorInput = document.getElementById('doctorInput');
    const targetNumberInput = document.getElementById('targetNumberInput');
    const thresholdInput = document.getElementById('thresholdInput');
    const speedSelect = document.getElementById('speedSelect');
    
    const monitorForm = document.getElementById('monitorForm');
    const btnSubmit = document.getElementById('btnSubmit');
    const btnTestNotify = document.getElementById('btnTestNotify');
    
    const statusIndicator = document.getElementById('statusIndicator');
    const statusDot = statusIndicator.querySelector('.status-dot');
    const statusText = document.getElementById('statusText');
    const latencyBadge = document.getElementById('latencyBadge');
    
    const monitorCountBadge = document.getElementById('monitorCountBadge');
    const monitorsGrid = document.getElementById('monitorsGrid');
    const emptyState = document.getElementById('emptyState');
    const alertAudio = document.getElementById('alertAudio');
    
    const logsConsole = document.getElementById('logsConsole');
    const btnClearLogs = document.getElementById('btnClearLogs');

    // WebSocket 實例與計時器變數
    let socket = null;
    let reconnectTimeout = null;
    let heartbeatInterval = null;

    // 1. 初始化瀏覽器系統通知權限 (Web Notifications API)
    function initNotifications() {
        if ('Notification' in window) {
            if (Notification.permission === 'default') {
                Notification.requestPermission().then(permission => {
                    appendLocalLog('System', `系統通知權限設定結果: ${permission}`);
                });
            }
        }
    }
    initNotifications();

    // 2. 使用 Web Audio API 合成醫院風格叫號聲，免去外部音源載入失敗之問題
    function playAlertSound() {
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) {
                if (alertAudio) {
                    alertAudio.currentTime = 0;
                    alertAudio.play().catch(err => console.log('音效播放受限:', err.message));
                }
                return;
            }
            
            const ctx = new AudioContext();
            
            // 第一音調：C5 (523.25 Hz)
            const osc1 = ctx.createOscillator();
            const gain1 = ctx.createGain();
            osc1.type = 'sine';
            osc1.connect(gain1);
            gain1.connect(ctx.destination);
            osc1.frequency.setValueAtTime(523.25, ctx.currentTime);
            gain1.gain.setValueAtTime(0, ctx.currentTime);
            gain1.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.05);
            gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
            osc1.start(ctx.currentTime);
            osc1.stop(ctx.currentTime + 0.5);
            
            // 第二音調：E5 (659.25 Hz)，延遲 0.15 秒啟動
            const osc2 = ctx.createOscillator();
            const gain2 = ctx.createGain();
            osc2.type = 'sine';
            osc2.connect(gain2);
            gain2.connect(ctx.destination);
            osc2.frequency.setValueAtTime(659.25, ctx.currentTime + 0.15);
            gain2.gain.setValueAtTime(0, ctx.currentTime + 0.15);
            gain2.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.2);
            gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
            osc2.start(ctx.currentTime + 0.15);
            osc2.stop(ctx.currentTime + 0.7);
            
        } catch (err) {
            console.warn('音效播放失敗:', err);
        }
    }

    // 3. 彈出系統瀏覽器推播通知
    function showBrowserNotification(title, body) {
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(title, {
                body: body,
                icon: 'https://cdn-icons-png.flaticon.com/512/822/822143.png'
            });
        }
    }

    // 4. 追加前端本地日誌到 Console 面板上
    function appendLocalLog(category, content) {
        const timeStr = new Date().toLocaleTimeString('zh-TW', { hour12: false });
        appendLogToUI(timeStr, category, content);
    }

    // 5. 將日誌行渲染至 UI，限制最大行數以防效能卡頓
    function appendLogToUI(timestamp, category, content) {
        if (!logsConsole) return;

        const logLine = document.createElement('div');
        logLine.className = `log-line ${category.toLowerCase()}-line`;
        logLine.innerHTML = `<span class="log-time">[${timestamp}]</span> <span class="log-cat">[${category}]</span> <span class="log-txt">${escapeHTML(content)}</span>`;
        
        logsConsole.appendChild(logLine);
        
        // 限制最多 150 行
        while (logsConsole.childNodes.length > 150) {
            logsConsole.removeChild(logsConsole.firstChild);
        }
        
        // 自動捲動至最底部
        logsConsole.scrollTop = logsConsole.scrollHeight;
    }

    // 輔助函式：逸出 HTML 字元防禦 XSS 攻擊
    function escapeHTML(str) {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // 6. 自後端 Express API 載入部門對照表 (啟動初始化用)
    async function loadDepartments() {
        try {
            const res = await fetch('/api/depts');
            if (!res.ok) throw new Error('無法取得部門對照表');
            const depts = await res.json();
            
            deptSelect.innerHTML = '<option value="" disabled selected>請選擇監控部門區塊...</option>';
            Object.entries(depts).forEach(([code, name]) => {
                const opt = document.createElement('option');
                opt.value = code;
                opt.textContent = `${name}`;
                deptSelect.appendChild(opt);
            });
        } catch (err) {
            console.error('載入部門代碼失敗:', err);
            deptSelect.innerHTML = '<option value="" disabled>載入失敗，請重新整理</option>';
            appendLocalLog('Error', '載入部門對照表失敗，請檢查網路連線。');
        }
    }
    loadDepartments();

    // 6.5 根據所選部門載入診間/櫃檯清單 (動態選單)
    async function loadClinics() {
        const deptCode = deptSelect.value;
        if (!deptCode) return;

        roomSelect.disabled = true;
        roomSelect.innerHTML = '<option value="" disabled selected>正在載入櫃檯與診間清單...</option>';
        customRoomGroup.style.display = 'none';
        roomInput.required = false;
        roomInput.value = '';
        doctorInput.value = '';

        try {
            const res = await fetch(`/api/clinics?deptCode=${deptCode}`);
            if (!res.ok) throw new Error('API 回應異常');
            const clinics = await res.json();

            roomSelect.innerHTML = '<option value="" disabled selected>請選擇櫃檯 / 診間...</option>';
            
            clinics.forEach(clinic => {
                const opt = document.createElement('option');
                opt.value = clinic.roomName;
                opt.dataset.doctor = clinic.doctorName;
                opt.textContent = `${clinic.roomName} (${clinic.doctorName})`;
                roomSelect.appendChild(opt);
            });

            // 增加一個手動輸入的備用選項
            const optCustom = document.createElement('option');
            optCustom.value = '__custom__';
            optCustom.textContent = '➕ 手動輸入其他櫃檯 / 診間...';
            roomSelect.appendChild(optCustom);

            roomSelect.disabled = false;
        } catch (err) {
            console.warn('動態獲取診間列表失敗，切換為手動輸入模式:', err);
            roomSelect.innerHTML = '<option value="__custom__" selected>⚠️ 無法取得列表 (手動輸入)</option>';
            roomSelect.disabled = false;
            customRoomGroup.style.display = 'block';
            roomInput.required = true;
        }
    }

    // 監聽部門代碼異動，加載所屬診間
    deptSelect.addEventListener('change', loadClinics);

    // 監聽診間選擇
    roomSelect.addEventListener('change', () => {
        if (roomSelect.value === '__custom__') {
            customRoomGroup.style.display = 'block';
            roomInput.required = true;
            roomInput.focus();
            doctorInput.value = '';
        } else {
            customRoomGroup.style.display = 'none';
            roomInput.required = false;
            roomInput.value = roomSelect.value;
            
            // 自動帶入醫生姓名
            const selectedOpt = roomSelect.options[roomSelect.selectedIndex];
            doctorInput.value = selectedOpt.dataset.doctor || '';
        }
    });

    // 7. 建立 WebSocket 雙向低延遲通訊
    function connectWebSocket() {
        if (reconnectTimeout) clearTimeout(reconnectTimeout);
        if (heartbeatInterval) clearInterval(heartbeatInterval);

        // 更新 UI 為連線中
        statusDot.className = 'status-dot disconnected';
        statusText.textContent = '正在連線...';
        latencyBadge.textContent = '-- ms';
        latencyBadge.className = 'latency-badge';

        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws`;

        socket = new WebSocket(wsUrl);

        // 連線成功建立
        socket.onopen = () => {
            statusDot.className = 'status-dot connected';
            statusText.textContent = '看板同步中';
            appendLocalLog('System', '已成功與 WebSocket 伺服器建立通道');

            // 啟動心跳探測計時器，每 3 秒發送一次 ping 以量測 RTT 延遲
            heartbeatInterval = setInterval(() => {
                if (socket.readyState === WebSocket.OPEN) {
                    socket.send(JSON.stringify({
                        action: 'ping',
                        timestamp: Date.now()
                    }));
                }
            }, 3000);
        };

        // 接收伺服器推播訊息
        socket.onmessage = (event) => {
            try {
                const payload = JSON.parse(event.data);
                
                switch (payload.type) {
                    // 心跳 Pong 回應，計算雙向往返延遲 (RTT)
                    case 'pong': {
                        const rtt = Date.now() - payload.timestamp;
                        latencyBadge.textContent = `${rtt} ms`;
                        
                        // 依據延遲時間給予不同狀態的顏色樣式
                        if (rtt < 30) {
                            latencyBadge.className = 'latency-badge latency-low';
                        } else if (rtt < 120) {
                            latencyBadge.className = 'latency-badge latency-mid';
                        } else {
                            latencyBadge.className = 'latency-badge latency-high';
                        }
                        break;
                    }

                    // 接收同步更新的監控卡片清單
                    case 'monitors':
                        renderMonitors(payload.data);
                        break;

                    // 接收警報事件
                    case 'alert':
                        appendLocalLog('Alert', `[警報事件] ${payload.data.title}: ${payload.data.description}`);
                        playAlertSound();
                        showBrowserNotification(payload.data.title, payload.data.description);
                        break;

                    // 接收伺服器端轉發的系統日誌
                    case 'log':
                        appendLogToUI(payload.data.timestamp, payload.data.category, payload.data.content);
                        break;

                    case 'error':
                        appendLocalLog('Error', `伺服器回應錯誤: ${payload.message}`);
                        alert(`操作失敗: ${payload.message}`);
                        break;

                    default:
                        console.warn('收到未知的 WS 訊息類型:', payload.type);
                }
            } catch (err) {
                console.error('解析 WebSocket 訊息出錯:', err);
            }
        };

        // 連線關閉，觸發自動重連
        socket.onclose = () => {
            statusDot.className = 'status-dot disconnected';
            statusText.textContent = '連線中斷';
            latencyBadge.textContent = '-- ms';
            latencyBadge.className = 'latency-badge';
            
            appendLocalLog('System', '與伺服器的連線已中斷，3 秒後將重試連線...');
            
            if (heartbeatInterval) clearInterval(heartbeatInterval);
            reconnectTimeout = setTimeout(connectWebSocket, 3000);
        };

        // 連線出錯
        socket.onerror = (err) => {
            console.error('WebSocket 出錯:', err);
            socket.close();
        };
    }
    connectWebSocket();

    // 8. 渲染監控看板卡片清單
    function renderMonitors(monitors) {
        monitorCountBadge.textContent = `${monitors.length} 個任務`;

        if (monitors.length === 0) {
            emptyState.style.display = 'flex';
            
            // 移除舊有的卡片
            const cards = monitorsGrid.querySelectorAll('.monitor-card');
            cards.forEach(card => card.remove());
            return;
        }

        emptyState.style.display = 'none';

        // 收集現存卡片 ID，清除已不存在的卡片
        const existingCardIds = Array.from(monitorsGrid.querySelectorAll('.monitor-card'))
            .map(card => card.dataset.id);

        const currentIds = monitors.map(m => m.id);
        existingCardIds.forEach(id => {
            if (!currentIds.includes(id)) {
                const cardToRemove = monitorsGrid.querySelector(`.monitor-card[data-id="${id}"]`);
                if (cardToRemove) cardToRemove.remove();
            }
        });

        // 建立或更新每一張卡片
        monitors.forEach(monitor => {
            let card = monitorsGrid.querySelector(`.monitor-card[data-id="${monitor.id}"]`);
            const isNew = !card;

            if (isNew) {
                card = document.createElement('div');
                card.className = 'monitor-card';
                card.dataset.id = monitor.id;
            }

            const currentSeqVal = monitor.currentSeq;
            const targetVal = monitor.targetNumber;
            const threshold = monitor.alertThreshold;

            let diffText = '-';
            let estWaitText = '-';
            let numColorClass = '';
            let badgeClass = 'badge-waiting';
            let statusLabel = monitor.status;

            const diff = targetVal - currentSeqVal;
            
            if (currentSeqVal === targetVal) {
                diffText = '已到號';
                estWaitText = '立即就診';
                numColorClass = 'danger-color';
                badgeClass = 'badge-urgent';
                statusLabel = '目標已到號';
            } else if (diff > 0) {
                diffText = `剩餘 ${diff} 人`;
                
                // 模擬估計時間：每人約 3 分鐘
                estWaitText = `${diff * 3} 分鐘`;
                
                if (diff <= threshold) {
                    numColorClass = 'warning-color';
                    badgeClass = 'badge-alert';
                    statusLabel = '即將到號';
                } else {
                    numColorClass = '';
                    badgeClass = 'badge-waiting';
                    statusLabel = '排隊中';
                }
            } else {
                diffText = `已過號 ${Math.abs(diff)} 人`;
                estWaitText = '請前往辦理說明';
                numColorClass = 'muted-color';
                badgeClass = 'badge-missed';
                statusLabel = '已過號';
            }

            if (monitor.completed) {
                badgeClass = 'badge-finished';
                statusLabel = '已歸檔';
            }

            // 模擬速度中文化文字
            const speedNames = {
                'slow': '慢速',
                'normal': '一般',
                'fast': '快速',
                'manual': '手動'
            };

            // 卡片 HTML 模板填充
            card.innerHTML = `
                <div class="card-top">
                    <div class="card-title-group">
                        <h3>${escapeHTML(monitor.roomName)}</h3>
                        <p>${escapeHTML(monitor.deptName)}</p>
                    </div>
                    <span class="card-badge ${badgeClass}">${statusLabel}</span>
                </div>
                
                <div class="card-body">
                    <div class="doctor-info">
                        <span class="doctor-name"><i class="fa-solid fa-user-tie"></i> 專員：${escapeHTML(monitor.doctorName)}</span>
                        <div class="target-info">
                            <span>您的目標號碼:</span>
                            <span class="target-num-badge">${monitor.targetNumber} 號</span>
                        </div>
                    </div>
                    <div class="queue-number-box">
                        <span class="number-label">目前叫號</span>
                        <span class="number-val ${numColorClass}">${monitor.currentSeq}</span>
                    </div>
                </div>
                
                <div class="card-bottom-info">
                    <div class="people-left">
                        <i class="fa-solid fa-users"></i> 進度：<strong>${diffText}</strong>
                    </div>
                    <div class="time-est">
                        <i class="fa-solid fa-hourglass-half"></i> 估計等待：<strong>${estWaitText}</strong>
                    </div>
                </div>
                
                <div class="card-controls">
                    <span class="update-time"><i class="fa-solid fa-rotate"></i> ${monitor.lastUpdated}</span>
                    <div class="controls-buttons">
                        <!-- 模擬速度調整選單 -->
                        <div class="speed-control-wrapper">
                            <i class="fa-solid fa-gauge-simple-high speed-icon"></i>
                            <select class="speed-inline-select" data-id="${monitor.id}">
                                <option value="slow" ${monitor.tickSpeed === 'slow' ? 'selected' : ''}>慢速</option>
                                <option value="normal" ${monitor.tickSpeed === 'normal' ? 'selected' : ''}>一般</option>
                                <option value="fast" ${monitor.tickSpeed === 'fast' ? 'selected' : ''}>快速</option>
                                <option value="manual" ${monitor.tickSpeed === 'manual' ? 'selected' : ''}>手動</option>
                            </select>
                        </div>
                        
                        <!-- 手動微調叫號按鈕 -->
                        <button class="mock-control-btn btn-down" title="叫號遞減" ${monitor.completed ? 'disabled' : ''}>
                            <i class="fa-solid fa-minus"></i>
                        </button>
                        <button class="mock-control-btn btn-up" title="叫號遞增" ${monitor.completed ? 'disabled' : ''}>
                            <i class="fa-solid fa-plus"></i>
                        </button>
                        
                        <!-- 刪除任務 -->
                        <button class="btn btn-danger btn-icon btn-delete" title="刪除監控任務">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </div>
                </div>
            `;

            // 綁定卡片內按鈕與變更事件
            const btnDelete = card.querySelector('.btn-delete');
            btnDelete.onclick = () => deleteMonitor(monitor.id);

            const btnDown = card.querySelector('.btn-down');
            const btnUp = card.querySelector('.btn-up');
            btnDown.onclick = () => tickMonitor(monitor.id, 'down');
            btnUp.onclick = () => tickMonitor(monitor.id, 'up');

            const speedInlineSelect = card.querySelector('.speed-inline-select');
            speedInlineSelect.onchange = (e) => updateSimulationSpeed(monitor.id, e.target.value);

            if (isNew) {
                monitorsGrid.appendChild(card);
            }
        });
    }

    // 9. 用戶端操作 API (透過 WebSockets 發送 action)
    
    // 新增監控任務
    monitorForm.onsubmit = (e) => {
        e.preventDefault();

        const deptCode = deptSelect.value;
        let roomName = '';
        if (roomSelect.value === '__custom__') {
            roomName = roomInput.value.trim();
        } else {
            roomName = roomSelect.value;
        }

        const doctorName = doctorInput.value.trim();
        const targetNumber = targetNumberInput.value;
        const alertThreshold = thresholdInput.value;
        const tickSpeed = speedSelect.value;

        if (!deptCode || !roomName || !targetNumber) {
            alert('請選擇或輸入完整的櫃檯/診間名稱與目標號碼！');
            return;
        }

        btnSubmit.disabled = true;
        btnSubmit.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 送出設定中...';

        try {
            if (socket && socket.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify({
                    action: 'add_monitor',
                    data: {
                        deptCode,
                        roomName,
                        doctorName,
                        targetNumber,
                        alertThreshold,
                        tickSpeed
                    }
                }));
                
                // 新增成功清空輸入欄位方便下一次輸入
                targetNumberInput.value = '';
                roomInput.value = '';
                doctorInput.value = '';
                
                // 重設下拉選單狀態
                roomSelect.selectedIndex = -1;
                roomSelect.disabled = true;
                roomSelect.innerHTML = '<option value="" disabled selected>請先選擇部門區塊...</option>';
                customRoomGroup.style.display = 'none';
                
                // 提示通知權限
                if ('Notification' in window && Notification.permission === 'default') {
                    Notification.requestPermission();
                }
            } else {
                alert('連線不可用，請等待重新連線。');
            }
        } catch (err) {
            console.error('新增監控送出錯誤:', err);
        } finally {
            btnSubmit.disabled = false;
            btnSubmit.innerHTML = '<i class="fa-solid fa-play"></i> 啟動看板監控';
        }
    };

    // 刪除監控任務
    function deleteMonitor(id) {
        if (!confirm('您確定要停止並移除此櫃檯的監控看板嗎？')) return;
        
        if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({
                action: 'delete_monitor',
                data: { id }
            }));
        }
    }

    // 手動微調叫號進度
    function tickMonitor(id, direction) {
        if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({
                action: 'tick_monitor',
                data: { id, direction }
            }));
        }
    }

    // 更新單一卡片的模擬跳號速度
    function updateSimulationSpeed(id, speed) {
        if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({
                action: 'update_speed',
                data: { id, speed }
            }));
        }
    }

    // 系統測試通知點擊
    btnTestNotify.onclick = async () => {
        btnTestNotify.disabled = true;
        btnTestNotify.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 發送中...';
        
        if ('Notification' in window && Notification.permission !== 'granted') {
            await Notification.requestPermission();
        }

        if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({
                action: 'test_notification'
            }));
        } else {
            alert('連線異常，無法發送測試。');
        }

        setTimeout(() => {
            btnTestNotify.disabled = false;
            btnTestNotify.innerHTML = '<i class="fa-solid fa-paper-plane"></i> 測試通知';
        }, 1000);
    };

    // 清除前端日誌面板
    btnClearLogs.onclick = () => {
        if (logsConsole) {
            logsConsole.innerHTML = '<div class="log-line system-line">[00:00:00] [System] 日誌控制台已被使用者清空。</div>';
            appendLocalLog('System', '日誌清空完成。');
        }
    };
});
