// ===== 로그인 관련 요소 =====
const loginContainer = document.getElementById('loginContainer');
const terminalContainer = document.getElementById('terminalContainer');
const loginForm = document.getElementById('loginForm');
const passwordInput = document.getElementById('passwordInput');
const loginError = document.getElementById('loginError');
const logoutBtn = document.getElementById('logoutBtn');

// ===== 터미널 관련 요소 =====
const terminalOutput = document.getElementById('terminalOutput');
const terminalInput = document.getElementById('terminalInput');
const statusIndicator = document.getElementById('status');
const clearBtn = document.getElementById('clearBtn');

// ===== 상태 변수 =====
let isConnected = false;
let isAuthenticated = false;
let authToken = null;
let commandHistory = [];
let historyIndex = -1;
let socket = null;

// ===== 로그인 처리 =====
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = passwordInput.value;
    
    try {
        const response = await fetch('/auth', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ password })
        });
        
        const result = await response.json();
        
        if (result.success) {
            authToken = result.token;
            isAuthenticated = true;
            loginError.textContent = '';
            showTerminalScreen();
            connectSocket();
        } else {
            loginError.textContent = '❌ ' + result.message;
            passwordInput.value = '';
            passwordInput.focus();
        }
    } catch (error) {
        loginError.textContent = '❌ 서버 연결 오류';
        console.error('Auth error:', error);
    }
});

// 로그아웃 처리
logoutBtn.addEventListener('click', () => {
    if (socket) {
        socket.disconnect();
    }
    isAuthenticated = false;
    authToken = null;
    isConnected = false;
    loginContainer.style.display = 'flex';
    terminalContainer.style.display = 'none';
    passwordInput.value = '';
    loginError.textContent = '';
    terminalOutput.innerHTML = '';
    commandHistory = [];
    historyIndex = -1;
    passwordInput.focus();
});

// 화면 전환 함수
function showTerminalScreen() {
    loginContainer.style.display = 'none';
    terminalContainer.style.display = 'flex';
    terminalInput.focus();
}

// ===== Socket.io 연결 =====
function connectSocket() {
    socket = io();
    
    socket.on('connect', () => {
        console.log('✓ 서버 연결됨');
        updateStatus(true);
        // 인증 토큰과 함께 터미널 초기화
        socket.emit('init_terminal', authToken);
    });

    socket.on('terminal_ready', () => {
        addOutput('=== 🔐 Kali Linux Web Terminal (Secured) ===\n');
        addOutput('✓ 터미널 준비 완료! 명령어를 입력하세요.\n');
        addOutput('⚠️ 위험한 명령어는 자동으로 차단됩니다.\n\n');
        terminalInput.focus();
    });

    socket.on('terminal_output', (data) => {
        addOutput(data);
        scrollToBottom();
    });

    socket.on('terminal_closed', () => {
        addOutput('\n[터미널 세션 종료]\n');
        updateStatus(false);
    });

    socket.on('auth_required', () => {
        addOutput('\n[오류] 인증이 필요합니다. 페이지를 다시 로드해주세요.\n');
        updateStatus(false);
    });

    socket.on('error', (error) => {
        addOutput(`\n[오류] ${error}\n`);
    });

    socket.on('disconnect', () => {
        console.log('✗ 서버 연결 해제');
        updateStatus(false);
        addOutput('\n[연결 해제]\n');
    });
}

// ===== 입력 처리 =====
terminalInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        const input = terminalInput.value;
        if (input.trim()) {
            // 명령어 미리보기
            addOutput('$ ' + input + '\n');
            commandHistory.push(input);
            historyIndex = commandHistory.length;
            socket.emit('terminal_input', input + '\n');
        }
        terminalInput.value = '';
    } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (historyIndex > 0) {
            historyIndex--;
            terminalInput.value = commandHistory[historyIndex];
        }
    } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (historyIndex < commandHistory.length - 1) {
            historyIndex++;
            terminalInput.value = commandHistory[historyIndex];
        } else {
            historyIndex = commandHistory.length;
            terminalInput.value = '';
        }
    } else if (e.key === 'Tab') {
        e.preventDefault();
        socket.emit('terminal_input', '\t');
    }
});

// Clear 버튼
clearBtn.addEventListener('click', () => {
    terminalOutput.innerHTML = '';
    socket.emit('terminal_input', 'clear\n');
});

// ===== 유틸리티 함수 =====
function addOutput(text) {
    const cleanText = text
        .replace(/\x1B\[[0-9;?]*[A-Za-z]/g, '') // CSI 코드
        .replace(/\x1B\][0-9;]*[^\x07]*\x07/g, '') // OSC 코드
        .replace(/\x1B[\(\)][A-Za-z0-9]/g, '') // ESC( 및 ESC)
        .replace(/\x1B[P^_].*?\x1B\\/gs, '') // DCS 및 기타
        .replace(/\x1B[=><]/g, '') // ESC = > <
        .replace(/\x1B/g, '') // 남은 ESC 문자
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '')
        .replace(/\n+/g, '\n');

    terminalOutput.innerHTML += cleanText;
}

function scrollToBottom() {
    terminalOutput.scrollTop = terminalOutput.scrollHeight;
}

function updateStatus(connected) {
    isConnected = connected;
    if (connected) {
        statusIndicator.textContent = '✓ 연결됨';
        statusIndicator.classList.remove('disconnected');
        statusIndicator.classList.add('connected');
    } else {
        statusIndicator.textContent = '✗ 연결 끊김';
        statusIndicator.classList.remove('connected');
        statusIndicator.classList.add('disconnected');
    }
}

// ===== 페이지 로드 시 =====
window.addEventListener('load', () => {
    // 터미널 화면 숨김
    terminalContainer.style.display = 'none';
    // 로그인 폼에 포커스
    passwordInput.focus();
});

// 한글 입력 처리
terminalInput.addEventListener('compositionend', (e) => {
    if (e.key === 'Enter') {
        const event = new KeyboardEvent('keydown', { key: 'Enter' });
        terminalInput.dispatchEvent(event);
    }
});
