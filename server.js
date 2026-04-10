const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const pty = require('node-pty');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

// 비밀번호 필수 확인
if (!ADMIN_PASSWORD) {
  console.error('❌ 오류: ADMIN_PASSWORD 환경변수가 설정되어야 합니다!');
  console.error('예: ADMIN_PASSWORD="your_password" node server.js');
  process.exit(1);
}

const shells = {};
const authenticatedSessions = new Set();

// 위험한 명령어 목록 (항상 차단)
const DANGEROUS_COMMANDS = [
  'rm -rf /',
  'mkfs',
  'dd if=/dev/zero',
  ':(){:|:&};:',  // fork bomb
  'reboot',
  'shutdown',
  'poweroff',
  'halt'
];

// 허용된 명령어 (화이트리스트 모드 - 주석 처리됨, 필요시 활성화)
// const ALLOWED_COMMANDS = ['ls', 'pwd', 'cat', 'echo', 'grep', 'find', 'ps', 'whoami'];

// 비밀번호 해시 비교 (간단한 버전)
function verifyPassword(inputPassword) {
  return inputPassword === ADMIN_PASSWORD;
}

// 명령어 검증 함수
function isCommandAllowed(command) {
  const cmd = command.trim().toLowerCase();
  
  // 위험한 명령어 차단
  for (let dangerous of DANGEROUS_COMMANDS) {
    if (cmd.includes(dangerous)) {
      return false;
    }
  }
  
  // 추가 위험 패턴
  if (cmd.includes('$(') || cmd.includes('`') || cmd.includes('&& rm') || cmd.includes('| rm')) {
    return false;
  }
  
  return true;
}

// POST 인증 엔드포인트
app.post('/auth', (req, res) => {
  const { password } = req.body;
  
  if (!password) {
    return res.json({ success: false, message: '비밀번호를 입력하세요' });
  }
  
  if (verifyPassword(password)) {
    const token = crypto.randomBytes(16).toString('hex');
    authenticatedSessions.add(token);
    
    // 10분 후 토큰 만료
    setTimeout(() => {
      authenticatedSessions.delete(token);
    }, 10 * 60 * 1000);
    
    res.json({ success: true, token: token });
  } else {
    res.json({ success: false, message: '비밀번호가 틀렸습니다' });
  }
});

io.on('connection', (socket) => {
  console.log(`[연결] 사용자: ${socket.id}`);
  
  let isAuthenticated = false;

  // 터미널 세션 생성 (인증 필수)
  socket.on('init_terminal', (token) => {
    // 인증 확인
    if (!token || !authenticatedSessions.has(token)) {
      console.log(`[거부] 인증되지 않은 접근: ${socket.id}`);
      socket.emit('auth_required');
      return;
    }
    
    isAuthenticated = true;
    
    try {
      const shellType = 'bash';
      const shellArgs = ['--norc', '--noprofile'];
      const env = {
        ...process.env,
        PS1: '$ ',
        TERM: 'xterm-256color',
        LANG: 'C.UTF-8',
        BASH_ENV: '',
        ENV: ''
      };

      const shell = pty.spawn(shellType, shellArgs, {
        name: 'xterm-color',
        cols: 120,
        rows: 40,
        cwd: os.homedir(),
        env: env
      });

      shells[socket.id] = shell;
      console.log(`[터미널] ${socket.id}에 대한 쉘 생성됨 (인증됨)`);

      // 터미널 출력을 클라이언트로 전송
      shell.on('data', (data) => {
        socket.emit('terminal_output', data.toString());
      });

      shell.on('exit', () => {
        console.log(`[종료] ${socket.id}의 쉘 종료됨`);
        socket.emit('terminal_closed');
        delete shells[socket.id];
      });

      // 클라이언트 준비 완료 신호
      socket.emit('terminal_ready');
    } catch (err) {
      console.error('터미널 오류:', err);
      socket.emit('error', `터미널 초기화 오류: ${err.message}`);
    }
  });

  // 클라이언트에서 입력받음 (인증 필수)
  socket.on('terminal_input', (data) => {
    if (!isAuthenticated) {
      socket.emit('error', '인증이 필요합니다');
      return;
    }
    
    // 명령어 검증
    if (!isCommandAllowed(data)) {
      socket.emit('error', `⚠️ 이 명령어는 보안상 차단되었습니다: ${data.trim()}`);
      if (shells[socket.id]) {
        shells[socket.id].write('\n'); // 프롬프트 표시
      }
      return;
    }
    
    if (shells[socket.id]) {
      shells[socket.id].write(data);
    }
  });

  // 창 크기 변경
  socket.on('terminal_resize', (data) => {
    if (!isAuthenticated) return;
    
    if (shells[socket.id]) {
      shells[socket.id].resize(data.cols, data.rows);
    }
  });

  // 연결 해제
  socket.on('disconnect', () => {
    console.log(`[해제] 사용자: ${socket.id}`);
    if (shells[socket.id]) {
      shells[socket.id].kill();
      delete shells[socket.id];
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 Kali Linux Web Terminal 실행 중`);
  console.log(`📍 http://localhost:${PORT}`);
  console.log(`🌐 외부 접속: http://<당신의IP>:${PORT}\n`);
});
