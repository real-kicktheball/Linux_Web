🖥️ Kali Linux Web CLI Terminal
웹 브라우저에서 Kali Linux 환경의 터미널을 원격으로 제어할 수 있는 보안 웹 터미널 인터페이스입니다. Node.js와 Socket.io를 기반으로 하며, 실제 시스템 쉘과 연동되어 실시간 명령 처리를 지원합니다.

✨ 주요 기능
실시간 터미널 에뮬레이션: node-pty를 사용하여 실제 시스템 프로세스와 통신합니다.

보안 로그인: 세션 기반 인증 시스템을 통해 허가된 사용자만 터미널에 접근 가능합니다.

명령어 필터링: 시스템에 치명적인 위험 명령어(예: rm -rf /)를 사전에 차단하는 보안 로직이 포함되어 있습니다.

반응형 디자인: Kali Linux 테마를 적용한 깔끔하고 직관적인 UI/UX를 제공합니다.

ANSI 이스케이프 코드 처리: 터미널 출력의 특수 문자 및 색상 코드를 정제하여 표시합니다.

🛠 기술 스택
Backend: Node.js, Express

Real-time Communication: Socket.io

Terminal PTY: node-pty

Frontend: HTML5, CSS3, Vanilla JavaScript

🚀 시작하기
사전 준비 사항
Node.js (v14 이상 권장)

Linux 기반 환경 (Kali Linux 권장, 터미널 실행을 위함)

설치 방법
저장소를 클론합니다.

Bash
git clone https://github.com/your-username/kali-web-terminal.git
cd kali-web-terminal
의존성 패키지를 설치합니다.

Bash
npm install
서버를 실행합니다.

Bash
# 일반 실행
npm start

# 개발 모드 (Nodemon 사용)
npm run dev
브라우저에서 http://localhost:3000에 접속합니다.

🔒 환경 설정
보안을 위해 환경 변수를 통해 관리자 비밀번호를 설정할 수 있습니다. 기본값은 admin1234입니다.

Bash
# 환경 변수 설정 예시
export ADMIN_PASSWORD='your_strong_password'
npm start
⚠️ 보안 주의사항
이 프로젝트는 학습 및 관리 목적으로 제작되었습니다.

외부망에 공개할 경우 반드시 강력한 비밀번호를 설정하고, HTTPS(SSL) 설정을 권장합니다.

DANGEROUS_COMMANDS 목록을 통해 차단할 명령어를 server.js에서 직접 수정할 수 있습니다.

📄 라이선스
이 프로젝트는 MIT 라이선스 하에 배포됩니다. 자유롭게 수정 및 배포가 가능합니다.
