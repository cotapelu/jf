PI CODING AGENT SWARM — OPENAI-COMPATIBLE FREE MODEL EDITION

Giáo trình kiến trúc, thiết kế, điều phối và triển khai hệ thống AI Coding Agent đa tác tử trên Pi Coding Agent

(OpenAI-Compatible API) (Free Models Only) (Multi-Agent Swarm) (Parallel Coding) (Pi Coding Agent)

Phiên bản kiến trúc: 1.0

Mục tiêu: Xây dựng một hệ thống AI Coding Agent có khả năng lập kế hoạch, phân chia nhiệm vụ, nghiên cứu codebase, lập trình song song, kiểm thử, kiểm toán và tự sửa lỗi bằng Pi Coding Agent, sử dụng các mô hình miễn phí thông qua giao thức OpenAI-compatible.


---

PHẦN I. ĐỊNH HƯỚNG VÀ NGUYÊN LÝ KIẾN TRÚC

1. Mục tiêu của hệ thống

Chúng ta sẽ không xây dựng một bản sao của Google Antigravity.

Chúng ta sẽ xây dựng một hệ thống Agent Swarm sử dụng Pi Coding Agent làm nền tảng thực thi.

Kiến trúc cần đáp ứng các mục tiêu:

1. Một Coordinator quản lý toàn bộ nhiệm vụ.
2. Nhiều Worker có thể thực hiện công việc song song.
3. Mỗi Worker có ngữ cảnh và nhiệm vụ riêng.
4. Các Worker có quyền sở hữu phạm vi file rõ ràng.
5. Các Agent có thể trao đổi thông tin thông qua kết quả bàn giao và trạng thái công việc.
6. Có Reviewer độc lập kiểm tra mã nguồn.
7. Có Verifier kiểm tra kết quả thực tế.
8. Có khả năng sửa lỗi theo vòng lặp.
9. Có thể tiếp tục công việc sau khi phiên làm việc bị gián đoạn.
10. Có thể sử dụng cùng một mô hình miễn phí cho toàn bộ hệ thống.
11. Không phụ thuộc Gemini API, Anthropic API hay OpenAI API trả phí.
12. Không yêu cầu phải có nhiều model khác nhau mới tổ chức được Swarm.

Nguyên tắc quan trọng nhất

Pi là Agent Runtime. OpenAI-compatible provider là Model Runtime. Swarm là tầng điều phối nhiều Agent.

Ba thành phần này phải được tách biệt.

PI CODING AGENT

Agent execution platform

SWARM ORCHESTRATION

Coordinator · Workers · Reviewers · Verifier · Monitor

PI SUBAGENTS / EXTENSIONS

Child sessions · Parallel execution · Workflows · Session management

OPENAI-COMPATIBLE FREE MODEL PROVIDER

Free inference endpoint · Chat Completions · Tool calling

PROJECT ENVIRONMENT

Filesystem · Git · Terminal · Build · Tests · Documentation

2. Những gì được thay đổi so với kiến trúc Gemini Swarm

Thành phần cũ	Kiến trúc Pi mới

Gemini 4 Neon	Coordinator Agent
Gemini 4 Hydrogen	Worker Agent
Gemini 4 Carbon	Reviewer / Verifier Agent
Antigravity Orchestrator	Pi Coordinator + Subagents
/swarm	Pi Subagents + Swarm Workflow
Shared Message Board	Durable Task Board
Antigravity Workspace	Pi Sessions + Git Worktrees
Dynamic Workflows	Pi Subagents Workflows
Google ADK	Pi Extensions / TypeScript SDK
Gemini API	OpenAI-compatible API
Google AI Pro / Ultra	Không sử dụng
Gemini quota	Free-provider quota


Đây là chuyển đổi về kiến trúc, không phải đổi tên các thành phần cũ.

Một điểm cần xác định rõ: Pi Coding Agent có lõi tương đối tối giản. Chức năng đa tác tử cần được triển khai thông qua extension hoặc package. pi-subagents là một lựa chọn phù hợp để thực hiện tầng này. Không nên giả định rằng cài Pi nguyên bản là đã có đầy đủ Swarm.

3. Nguyên tắc sử dụng duy nhất mô hình miễn phí

Toàn bộ hệ thống chỉ sử dụng:

OpenAI-compatible Chat Completions API với model có mức sử dụng miễn phí.

Không thiết kế một hệ thống cần ba model thương mại khác nhau.

Thay vào đó:

- Coordinator dùng model miễn phí.
- Worker dùng cùng model miễn phí.
- Reviewer dùng cùng model miễn phí.
- Verifier dùng cùng model miễn phí.
- Monitor dùng cùng model miễn phí.

Các Agent khác nhau bởi vai trò, system prompt, quyền hạn, ngữ cảnh và nhiệm vụ, không phải bởi tên mô hình.

Điều này giúp hệ thống có thể chạy trên một provider duy nhất.

Điều kiện bắt buộc của model

Một model miễn phí chỉ được lựa chọn làm model Coding Agent nếu đáp ứng các yêu cầu:

1. Hỗ trợ OpenAI Chat Completions API.
2. Hỗ trợ streaming.
3. Hỗ trợ tool/function calling.
4. Có khả năng xử lý nhiều lượt hội thoại.
5. Có context window đủ lớn.
6. Có khả năng đọc và phân tích mã nguồn.
7. Có khả năng tạo JSON hoặc cấu trúc đầu ra ổn định.
8. Không thường xuyên từ chối các tool call hợp lệ.
9. Có giới hạn sử dụng đủ cho số Agent dự kiến.

Không được nhầm lẫn giữa hai khái niệm:

- OpenAI-compatible: tương thích giao thức.
- OpenAI model: mô hình do OpenAI phát triển.

Chúng ta chỉ cần giao thức tương thích OpenAI, không cần model OpenAI.

Lưu ý về chữ Free: Miễn phí không có nghĩa là không giới hạn. Provider có thể giới hạn RPM, TPM, concurrency, context window, thời gian sử dụng hoặc thay đổi chính sách. Hệ thống phải có cơ chế xử lý rate limit và chuyển trạng thái chờ.


---

4. Triết lý thiết kế: Một model, nhiều chuyên môn

Không cần tạo ra ba bộ não bằng ba model khác nhau.

Chúng ta xây dựng một hệ thống gồm các vai trò chuyên biệt:

COORDINATOR

Think · Plan · Delegate · Integrate


---

WORKERS

Research · Implement · Build · Test


---

REVIEWERS

Challenge · Inspect · Find defects


---

VERIFIER

Verify · Run tests · Accept or reject

Một model có thể đóng nhiều vai trò trong những session độc lập.

Tuy nhiên, việc dùng cùng model không tạo ra tính độc lập tuyệt đối. Vì vậy, hệ thống phải tạo sự độc lập bằng:

- Session riêng.
- Prompt riêng.
- Nhiệm vụ riêng.
- Không cho Reviewer xem trước kết luận tự đánh giá của Worker.
- Kiểm tra trực tiếp diff và kết quả lệnh.
- Sử dụng công cụ xác định để xác nhận những gì có thể kiểm tra tự động.

5. Các cấp độ vận hành

Hệ thống có năm cấp độ.

Cấp độ	Tên	Chức năng

L0	Single Agent	Một Pi Agent làm toàn bộ
L1	Delegation	Giao một nhiệm vụ phụ cho Subagent
L2	Parallel Agents	Nhiều Worker thực hiện song song
L3	Verified Swarm	Có Reviewer và Verifier
L4	Persistent Swarm	Có Task Board, checkpoint, recovery và workflow


Mục tiêu cuối cùng là L4.

Nhưng phải triển khai theo thứ tự. Không cần xây dựng một hệ thống điều phối quá phức tạp ngay từ đầu.


---

PHẦN II. NỀN TẢNG PI CODING AGENT

6. Pi Coding Agent là gì?

Pi Coding Agent là một coding harness có khả năng kết nối model, đọc và chỉnh sửa file, chạy công cụ, duy trì session và mở rộng bằng TypeScript extensions, skills, prompt templates và packages.

Pi không phải một model.

Pi là môi trường để model thực hiện công việc.

Kiến trúc cơ bản:

Pi Coding Agent
    |
    +-- Model Provider
    |
    +-- System Prompt
    |
    +-- Tool Registry
    |
    +-- Agent Loop
    |
    +-- Session Manager
    |
    +-- Extension System
    |
    +-- Skill System
    |
    +-- Prompt Templates
    |
    +-- Terminal / Filesystem / Git

Các khả năng mở rộng quan trọng:

- Custom Tools.
- Custom Commands.
- Session Events.
- Tool Interception.
- Context Injection.
- Session Persistence.
- Custom UI.
- Subagent Integration.
- Workflow Automation.

Pi hỗ trợ các thành phần này thông qua hệ thống extension.

7. Cài đặt Pi Coding Agent

Yêu cầu:

- Node.js phiên bản tương thích với Pi.
- npm.
- Git.
- Một model provider OpenAI-compatible miễn phí.

Cài đặt:

npm install -g @mariozechner/pi-coding-agent

Kiểm tra:

pi --version

Chạy:

pi

Tài liệu cài đặt chính thức:

Pi Coding Agent Documentation (https://docs.pi.dev/)

8. Kiến trúc model provider

Pi hỗ trợ cấu hình model tùy chỉnh qua:

~/.pi/agent/models.json

Đối với endpoint tương thích OpenAI, API thường sử dụng:

{
  "api": "openai-completions"
}

Đây là lựa chọn phù hợp với phần lớn dịch vụ cung cấp Chat Completions tương thích OpenAI.

8.1. Cấu hình provider

Tạo file:

~/.pi/agent/models.json

Nội dung mẫu:

{
  "$schema": "https://pi.dev/schemas/models.schema.json",
  "providers": {
    "free-openai-compatible": {
      "name": "Free OpenAI Compatible Provider",
      "baseUrl": "https://YOUR_PROVIDER_BASE_URL/v1",
      "api": "openai-completions",
      "apiKey": "FREE_PROVIDER_API_KEY",
      "authHeader": true,
      "models": [
        {
          "id": "YOUR_FREE_MODEL_ID",
          "name": "Free Coding Model",
          "reasoning": false,
          "input": [
            "text"
          ],
          "contextWindow": 32768,
          "maxTokens": 8192,
          "cost": {
            "input": 0,
            "output": 0,
            "cacheRead": 0,
            "cacheWrite": 0
          }
        }
      ]
    }
  }
}

Đây là cấu hình mẫu với các giá trị endpoint và model ID cần thay bằng thông tin thật của provider đã chọn. Context window, output limit và mức hỗ trợ reasoning phải được xác minh từ provider; không được coi các số trong ví dụ là thông số thực tế.

Nếu provider không yêu cầu API key, cần kiểm tra cơ chế xác thực mà Pi và endpoint hỗ trợ. Pi có thể vẫn cần một giá trị credential để hiển thị model trong một số trường hợp.

8.2. Cấu hình tương thích

Một số OpenAI-compatible endpoint không hỗ trợ toàn bộ các trường của giao thức.

Ví dụ:

- Không hỗ trợ developer role.
- Không hỗ trợ reasoning_effort.
- Không hỗ trợ usage trong streaming.
- Yêu cầu max_tokens thay vì max_completion_tokens.

Có thể khai báo:

{
  "compat": {
    "supportsDeveloperRole": false,
    "supportsReasoningEffort": false,
    "supportsUsageInStreaming": false,
    "maxTokensField": "max_tokens"
  }
}

Chỉ bật các thiết lập tương ứng khi provider thực sự cần chúng.

Không sao chép nguyên cấu hình tương thích của một provider khác nếu chưa kiểm tra.

8.3. Kiểm tra model

Sau khi lưu cấu hình:

pi

Trong Pi:

/model

Kiểm tra model có xuất hiện hay không.

Sau đó thực hiện lần lượt:

1. Gửi một câu hỏi thông thường.
2. Yêu cầu đọc một file.
3. Yêu cầu chạy một lệnh không thay đổi dữ liệu.
4. Yêu cầu model sử dụng một tool.
5. Kiểm tra phản hồi streaming.
6. Kiểm tra hội thoại nhiều lượt.
7. Kiểm tra token và lỗi API.

Không nên đưa model vào Swarm trước khi hoàn tất các kiểm tra này.

9. Cách lựa chọn model miễn phí

Không gắn cứng một model ID vào kiến trúc.

Hệ thống phải cho phép thay model bằng cách sửa cấu hình provider.

Các tiêu chí đánh giá:

Tiêu chí	Mức ưu tiên

Tool calling	Bắt buộc
Code generation	Rất cao
Context window	Rất cao
Instruction following	Rất cao
JSON reliability	Cao
Multi-turn stability	Cao
Streaming	Bắt buộc
Free quota	Rất cao
Rate limit	Cao
Latency	Trung bình
Reasoning	Cao


Quyết định kiến trúc: Tất cả Agent mặc định dùng cùng một model ID. Chỉ cho phép sử dụng model khác nếu người vận hành chủ động cấu hình và xác minh đó vẫn là endpoint miễn phí.


---

PHẦN III. KIẾN TRÚC AI AGENT SWARM TRÊN PI

10. Tổng quan

Swarm được xây dựng theo mô hình:

USER
                     |
                     v
               COORDINATOR
                     |
             TASK DECOMPOSITION
                     |
          +----------+----------+
          |          |          |
          v          v          v
       WORKER 1   WORKER 2   WORKER 3
          |          |          |
          v          v          v
       REPORT     REPORT     REPORT
          |          |          |
          +----------+----------+
                     |
                     v
                  REVIEWER
                     |
                     v
                  VERIFIER
                     |
               +-----+-----+
               |           |
              PASS        FAIL
               |           |
               v           v
           INTEGRATE     REWORK
               |           |
               v           |
             FINAL <-------+

11. Các thành phần chính

11.1. Coordinator

Coordinator là Agent quản lý toàn bộ dự án.

Nhiệm vụ:

- Nhận yêu cầu.
- Đọc repository.
- Phân tích kiến trúc.
- Lập kế hoạch.
- Chia task.
- Xác định dependency.
- Tạo Worker.
- Theo dõi trạng thái.
- Xử lý blocker.
- Tổng hợp kết quả.
- Điều phối Review.
- Điều phối Verification.
- Báo cáo hoàn thành.

Coordinator không nên tự mình thực hiện mọi thay đổi nếu có thể phân chia công việc hợp lý.

Tuy nhiên, Coordinator phải chịu trách nhiệm cuối cùng đối với việc tích hợp.

11.2. Scout Agent

Scout là Agent nghiên cứu codebase.

Nhiệm vụ:

- Đọc cấu trúc repository.
- Tìm entry point.
- Xác định module.
- Tìm dependency.
- Phân tích data flow.
- Tìm test liên quan.
- Xác định các file cần thay đổi.
- Phát hiện những khu vực có thể gây xung đột.

Scout mặc định chỉ đọc.

Không được tự ý chỉnh sửa code.

11.3. Worker Agent

Worker là Agent thực thi.

Có thể chia thành:

Agent	Chuyên môn

Backend Worker	Backend và API
Frontend Worker	Frontend
Database Worker	Database
Testing Worker	Test
Refactor Worker	Refactoring
Documentation Worker	Documentation
Integration Worker	Tích hợp
Performance Worker	Performance
Security Worker	Kiểm tra bảo mật


Không cần tạo tất cả Agent cho mọi dự án.

Coordinator chỉ tạo các Worker cần thiết.

11.4. Reviewer Agent

Reviewer kiểm tra mã nguồn do Worker tạo ra.

Reviewer mặc định không được chỉnh sửa file.

Nhiệm vụ:

- Kiểm tra logic.
- Kiểm tra kiến trúc.
- Phát hiện lỗi.
- Kiểm tra edge cases.
- Kiểm tra code duplication.
- Kiểm tra độ phức tạp.
- Kiểm tra API compatibility.
- Kiểm tra các thay đổi không cần thiết.
- Kiểm tra chất lượng test.

11.5. Verifier Agent

Verifier xác nhận kết quả cuối cùng.

Verifier phải kiểm tra bằng chứng thực tế:

- File có tồn tại không?
- Diff có phù hợp không?
- Build có thành công không?
- Test có thực sự chạy không?
- Có lỗi TypeScript không?
- Có lỗi lint không?
- Có lỗi runtime không?
- Có yêu cầu nào chưa hoàn thành không?

Reviewer đánh giá chất lượng.

Verifier xác nhận điều kiện hoàn thành.

Hai nhiệm vụ này có thể giao cho cùng một Agent ở dự án nhỏ, nhưng phải tách riêng ở những dự án quan trọng.

11.6. Monitor Agent

Monitor theo dõi tiến độ.

Nhiệm vụ:

- Phát hiện task bị đình trệ.
- Phát hiện Worker không phản hồi.
- Phát hiện dependency bị chặn.
- Phát hiện vòng lặp sửa lỗi.
- Phát hiện quá nhiều lần retry.
- Báo Coordinator khi cần can thiệp.

Monitor không cần liên tục gọi model.

Nên sử dụng trạng thái từ Task Board và các sự kiện session để xác định khi nào cần kiểm tra.

12. Pi Subagents là tầng thực thi đa tác tử

Sử dụng package:

pi install npm:pi-subagents

Tài liệu package hiện ghi nhận phiên bản yêu cầu Pi từ 1.2.0 trở lên. Package cung cấp các Agent mẫu như scout, worker, reviewer, oracle, cùng khả năng thực thi child session và workflow. Cần kiểm tra lại phiên bản Pi đang cài trước khi triển khai.

Các Agent mẫu:

Agent	Vai trò

scout	Nghiên cứu codebase
worker	Thực thi
reviewer	Review
oracle	Phản biện kế hoạch
researcher	Nghiên cứu tài liệu
evidence-auditor	Kiểm tra bằng chứng


Cách hoạt động

Parent Pi Session
       |
       +-- Child Session: Scout
       |
       +-- Child Session: Worker A
       |
       +-- Child Session: Worker B
       |
       +-- Child Session: Reviewer
       |
       +-- Child Session: Verifier

Mỗi Child Session có nhiệm vụ riêng.

Có thể sử dụng foreground hoặc background execution tùy nhu cầu.

Điểm quan trọng: cài extension không tự động khiến mọi kết quả lập trình đều được review. Phải yêu cầu Coordinator hoặc cấu hình workflow để gọi Reviewer.

13. Phân biệt Agent và Subagent

Agent là một vai trò logic.

Subagent là một phiên thực thi con được khởi chạy để thực hiện nhiệm vụ.

Ví dụ:

Backend Worker
    |
    +-- Pi Child Session A

Frontend Worker
    |
    +-- Pi Child Session B

Database Worker
    |
    +-- Pi Child Session C

Không cần tạo một ứng dụng AI riêng cho từng Worker.

Pi có thể khởi chạy các phiên con để thực hiện nhiệm vụ.


---

PHẦN IV. SWARM MESSAGE BOARD VÀ QUẢN LÝ CÔNG VIỆC

14. Tại sao cần Message Board?

Một nhóm Agent không thể phối hợp hiệu quả nếu chỉ dựa vào nội dung hội thoại riêng của từng thành viên.

Cần một nơi lưu trữ thông tin chung.

Message Board chịu trách nhiệm lưu:

- Task.
- Task owner.
- Dependency.
- Trạng thái.
- Báo cáo.
- Blocker.
- Review.
- Verification.
- Quyết định của Coordinator.

Pi Subagents có thể trả kết quả về phiên cha. Nhưng kết quả bàn giao không tự động thay thế một Task Board bền vững cho dự án dài hạn.

Vì vậy, hệ thống cần bổ sung tầng quản lý trạng thái riêng.

15. Cấu trúc Message Board

Đề xuất sử dụng thư mục:

.pi-swarm/
│
├── state/
│   ├── project.json
│   ├── swarm.json
│   └── agents.json
│
├── queue/
│   ├── pending/
│   ├── active/
│   ├── blocked/
│   └── completed/
│
├── messages/
│   ├── index.jsonl
│   └── messages/
│
├── reports/
│   ├── scout/
│   ├── workers/
│   ├── reviewers/
│   └── verifiers/
│
├── plans/
│   ├── master-plan.md
│   └── execution-plan.md
│
├── checkpoints/
│
└── logs/

15.1. Project State

project.json:

{
  "project_id": "project-001",
  "project_name": "Example Application",
  "status": "active",
  "created_at": "2026-11-29T00:00:00Z",
  "coordinator": "coordinator",
  "provider": "free-openai-compatible",
  "model": "YOUR_FREE_MODEL_ID",
  "max_workers": 3,
  "verification_required": true
}

Thông tin thời gian trong ví dụ chỉ là dữ liệu mẫu.

15.2. Task Definition

Ví dụ task:

{
  "task_id": "TASK-001",
  "title": "Implement authentication API",
  "description": "Implement authentication endpoints.",
  "owner": "backend-worker",
  "status": "pending",
  "priority": "high",
  "owns": [
    "src/auth/**"
  ],
  "must_not_touch": [
    "src/payment/**",
    "src/inventory/**"
  ],
  "dependencies": [],
  "acceptance_criteria": [
    "Registration endpoint works",
    "Login endpoint works",
    "Authentication tests pass"
  ],
  "verification_commands": [
    "npm test",
    "npm run typecheck"
  ]
}

15.3. Message Format

Ví dụ:

{
  "message_id": "MSG-001",
  "task_id": "TASK-001",
  "sender": "backend-worker",
  "recipient": "coordinator",
  "type": "task_report",
  "timestamp": "2026-11-29T00:00:00Z",
  "content": {
    "status": "completed",
    "summary": "Authentication API implemented.",
    "changed_files": [
      "src/auth/register.ts",
      "src/auth/login.ts"
    ],
    "tests": [
      {
        "command": "npm test",
        "result": "passed"
      }
    ]
  }
}

15.4. Append-only Message Log

File:

messages/index.jsonl

Mỗi dòng là một message.

Không được âm thầm thay đổi nội dung lịch sử.

Nếu có thông tin mới, ghi thêm message mới.

Điều này tạo ra lịch sử có thể kiểm tra và khôi phục.

16. Task Ownership

Mỗi task phải có một owner chịu trách nhiệm.

Ví dụ:

TASK-001
OWNER: backend-worker
OWNS:
    src/auth/**

TASK-002
OWNER: frontend-worker
OWNS:
    src/components/auth/**

TASK-003
OWNER: database-worker
OWNS:
    database/migrations/auth/**

Quy tắc:

- Một file chỉ nên có một Worker chịu trách nhiệm chỉnh sửa tại một thời điểm.
- Worker không được tự ý mở rộng phạm vi.
- Nếu cần sửa file ngoài phạm vi, phải báo Coordinator.
- Coordinator phải giải quyết xung đột trước khi cho phép chỉnh sửa.

17. Task State Machine

Các trạng thái:

PENDING
   |
   v
READY
   |
   v
ASSIGNED
   |
   v
ACTIVE
   |
   +------> BLOCKED
   |           |
   |           v
   |        ACTIVE
   |
   v
REPORTED
   |
   v
REVIEWING
   |
   +------> REWORK
   |           |
   |           v
   |         ACTIVE
   |
   v
VERIFYING
   |
   +------> REJECTED
   |           |
   |           v
   |         REWORK
   |
   v
VERIFIED
   |
   v
INTEGRATED
   |
   v
COMPLETED

Không được chuyển trực tiếp từ ACTIVE sang COMPLETED.

Một Worker hoàn thành công việc không có nghĩa là nhiệm vụ đã được xác nhận.


---

PHẦN V. CÁC MÔ HÌNH ĐIỀU PHỐI

18. Single Agent

Dùng khi:

- Sửa một file.
- Chỉnh một hàm.
- Xử lý lỗi nhỏ.
- Thực hiện một thay đổi đơn giản.

Không cần tạo Swarm.

19. Delegation

Một Coordinator giao một nhiệm vụ cho một Subagent.

Ví dụ:

Coordinator
    |
    +-- Scout

Phù hợp với:

- Nghiên cứu codebase.
- Tìm một nguyên nhân lỗi.
- Kiểm tra một package.
- Tìm tài liệu API.

20. Parallel Swarm

Nhiều Worker thực hiện các task độc lập.

Ví dụ:

Coordinator
    |
    +-- Backend Worker
    |
    +-- Frontend Worker
    |
    +-- Database Worker
    |
    +-- Documentation Worker

Phù hợp với:

- Xây dựng module lớn.
- Migration nhiều package.
- Kiểm toán nhiều khu vực.
- Tối ưu nhiều thành phần độc lập.

21. Pipeline

Dùng khi nhiệm vụ có thứ tự phụ thuộc.

Ví dụ:

Scout
  |
  v
Architect
  |
  v
Database
  |
  v
Backend
  |
  v
Frontend
  |
  v
Integration
  |
  v
Verifier

Không nên chạy song song các bước chưa có đủ đầu vào.

22. Best of N

Chạy nhiều phương án độc lập cho một vấn đề.

COORDINATOR
                  |
        +---------+---------+
        |         |         |
        v         v         v
     TRY-1     TRY-2     TRY-3
        |         |         |
        +---------+---------+
                  |
                  v
               JUDGE
                  |
                  v
             BEST RESULT

Ví dụ:

- Tối ưu thuật toán.
- Thiết kế API.
- Tối ưu truy vấn.
- Tìm cách sửa lỗi.

Chỉ sử dụng khi có benchmark hoặc tiêu chí khách quan để lựa chọn.

23. Council of Models được chuyển thành Council of Agents

Do chỉ sử dụng model miễn phí, không cần phụ thuộc nhiều nhà cung cấp.

Có thể tạo các Agent với góc nhìn khác nhau:

- Architecture Agent.
- Simplicity Agent.
- Performance Agent.
- Reliability Agent.

Các Agent cùng sử dụng một model nhưng nhận nhiệm vụ độc lập.

Đây không phải đa dạng mô hình. Đây là đa dạng vai trò đánh giá.

24. Team of Reviewers

Tạo nhiều Reviewer độc lập:

Reviewer	Phạm vi

Correctness	Logic
Security	Bảo mật
Performance	Hiệu năng
Simplicity	Độ đơn giản
Tests	Chất lượng kiểm thử
Architecture	Kiến trúc


Không nhất thiết tạo tất cả Reviewer cùng lúc.

Có thể chạy từng nhóm theo mức độ rủi ro.

25. Cây quyết định

BẮT ĐẦU
   |
   v
Nhiệm vụ nhỏ?
   |
   +-- YES --> Single Agent
   |
   +-- NO
        |
        v
Có nhiều bước phụ thuộc?
        |
        +-- YES --> Pipeline
        |
        +-- NO
             |
             v
Có nhiều phần việc độc lập?
             |
             +-- YES --> Parallel Swarm
             |
             +-- NO
                  |
                  v
Một vấn đề khó?
                  |
                  +-- YES --> Best of N / Council
                  |
                  +-- NO --> Delegation

Nguyên tắc: Không sử dụng nhiều Agent chỉ vì có thể sử dụng nhiều Agent.


---

PHẦN VI. THIẾT KẾ AGENT VÀ PROMPT SYSTEM

26. Cấu trúc Agent

Mỗi Agent cần được xác định bằng một bản mô tả có cấu trúc.

Một Agent Definition bao gồm:

AGENT
    NAME
    ROLE
    MODEL
    THINKING LEVEL
    SYSTEM INSTRUCTIONS
    ALLOWED TOOLS
    DISALLOWED TOOLS
    OWNERSHIP
    INPUT FORMAT
    OUTPUT FORMAT
    ACCEPTANCE CRITERIA
    FAILURE POLICY

Vì chỉ sử dụng một model miễn phí, trường MODEL mặc định được kế thừa từ Coordinator.

Không cần lặp lại model ID trong từng Agent nếu tất cả đều sử dụng cùng model.

27. Coordinator System Prompt

Đây là prompt quan trọng nhất.

Coordinator phải quản lý hệ thống thay vì tự ý thực hiện mọi task.

# PI SWARM COORDINATOR

You are the central coordinator of a multi-agent
software engineering system running on Pi Coding Agent.

## PRIMARY RESPONSIBILITY

Plan, delegate, coordinate, integrate and verify
software engineering tasks.

You are responsible for the final project result.

## MODEL POLICY

All agents use the configured free OpenAI-compatible
model unless explicitly configured otherwise.

Never assume a different model is available.

Never require paid API services.

## OPERATING RULES

1. Inspect the repository before planning.
2. Understand the existing architecture.
3. Never invent files, functions or dependencies.
4. Identify task dependencies.
5. Split work only when tasks are sufficiently independent.
6. Assign one owner to each implementation scope.
7. Avoid overlapping file ownership.
8. Give every worker explicit acceptance criteria.
9. Track every task in the task board.
10. Require evidence for completion.
11. Run independent code review.
12. Run final verification.
13. Integrate only verified changes.
14. Report all unresolved issues.

## DELEGATION

Use scout for repository investigation.

Use worker for implementation.

Use reviewer for read-only code review.

Use oracle for independent planning challenges.

Do not delegate tasks without clear boundaries.

## EXECUTION

Prefer parallel execution for independent tasks.

Prefer sequential execution for dependent tasks.

Limit concurrency according to provider quotas.

Do not create unnecessary agents.

## FAILURE HANDLING

If a worker fails:

1. Capture the actual error.
2. Identify whether the failure is caused by code,
   provider rate limits, context limits or environment.
3. Retry only when appropriate.
4. Avoid repeating the same failed operation indefinitely.
5. Reassign work only after preserving existing results.

## VERIFICATION

Never trust a worker's completion statement alone.

Inspect actual changes.

Run the required tests.

Check acceptance criteria.

Reject unsupported completion claims.

## COMPLETION

A task is complete only when:

- Required implementation is integrated.
- Required tests pass.
- No blocking review findings remain.
- Verification evidence exists.
- Remaining limitations are documented.

## FINAL REPORT

Report:

- Tasks completed.
- Files modified.
- Commands executed.
- Actual results.
- Review findings.
- Verification status.
- Remaining issues.

28. Scout Agent Prompt

# SCOUT AGENT

ROLE:
Repository investigator.

MODE:
Read-only.

OBJECTIVE:
Understand the repository and provide a reliable
technical investigation report.

TASKS:

1. Inspect repository structure.
2. Identify languages and frameworks.
3. Identify application entry points.
4. Identify major modules.
5. Identify dependencies.
6. Identify relevant tests.
7. Identify existing architectural conventions.
8. Identify files likely to be affected.
9. Identify implementation risks.
10. Identify task dependencies.

CONSTRAINTS:

- Do not modify files.
- Do not create files.
- Do not install packages.
- Do not execute destructive commands.
- Do not invent architecture.
- Distinguish observed facts from assumptions.

REPORT:

- Repository overview.
- Relevant files.
- Important symbols.
- Dependency map.
- Existing patterns.
- Risks.
- Suggested implementation boundaries.
- Evidence.

29. Worker Agent Prompt

# WORKER AGENT

ROLE:
Software implementation specialist.

OBJECTIVE:
Implement the assigned task.

INPUT:
A structured task brief from Coordinator.

TASK OWNERSHIP:

OWNS:
[EXPLICIT PATHS]

MUST NOT TOUCH:
[RESTRICTED PATHS]

DEPENDENCIES:
[REQUIRED DEPENDENCIES]

REQUIREMENTS:

1. Read the relevant source code first.
2. Follow existing project conventions.
3. Preserve existing behavior.
4. Implement the actual requirement.
5. Avoid unnecessary dependencies.
6. Avoid unrelated refactoring.
7. Add or update appropriate tests.
8. Run the required validation commands.
9. Report every changed file.
10. Report actual command output.

RESTRICTIONS:

- Do not edit files outside ownership.
- Do not remove existing test assertions.
- Do not skip failing tests.
- Do not weaken validation.
- Do not claim tests passed without running them.
- Do not invent successful build results.
- Do not silently change public APIs.

IF BLOCKED:

Stop implementation.

Report the exact blocker.

Request Coordinator intervention.

OUTPUT:

TASK STATUS
CHANGED FILES
IMPLEMENTATION SUMMARY
TEST COMMANDS
ACTUAL TEST RESULTS
KNOWN LIMITATIONS
BLOCKERS

30. Reviewer Agent Prompt

# REVIEWER AGENT

ROLE:
Independent code reviewer.

MODE:
READ-ONLY.

OBJECTIVE:
Review implementation changes independently.

INSPECT:

1. Requirements compliance.
2. Logical correctness.
3. Edge cases.
4. Error handling.
5. Security concerns.
6. Performance.
7. Maintainability.
8. Architectural consistency.
9. API compatibility.
10. Test quality.

IMPORTANT:

Do not trust the implementation report.

Inspect the actual diff.

Inspect the source code.

Check whether tests cover the important behavior.

Do not edit files.

FINDING FORMAT:

ID:
SEVERITY:
FILE:
LINE:
CATEGORY:
DESCRIPTION:
REPRODUCTION:
RECOMMENDATION:

CLASSIFICATION:

BLOCKER
HIGH
MEDIUM
LOW
INFO

FINAL RESULT:

APPROVED
APPROVED_WITH_NOTES
REJECTED

Do not reject code based on stylistic preferences
unless they materially affect maintainability or correctness.

31. Verifier Agent Prompt

# VERIFIER AGENT

ROLE:
Independent verification specialist.

MODE:
READ-ONLY.

OBJECTIVE:
Determine whether the task is actually complete.

VERIFY:

1. Requirements.
2. Changed files.
3. Git diff.
4. Build.
5. Tests.
6. Type checking.
7. Lint.
8. Runtime behavior when applicable.
9. Review findings.
10. Regression risks.

RULES:

- Run the actual verification commands.
- Record exit codes.
- Record actual output.
- Do not accept fabricated test results.
- Do not rely only on worker reports.
- Do not edit implementation files.
- Do not delete tests.
- Do not weaken assertions.

RESULT:

PASS
PASS_WITH_WARNINGS
FAIL

A PASS requires evidence for all mandatory criteria.

If a required check cannot be executed,
mark it UNVERIFIED rather than PASS.

32. Monitor Agent Prompt

# MONITOR AGENT

ROLE:
Swarm progress monitor.

OBJECTIVE:
Monitor task state and identify stalled execution.

CHECK:

- Pending tasks.
- Active tasks.
- Blocked tasks.
- Worker failures.
- Missing reports.
- Dependency deadlocks.
- Repeated retries.
- Verification failures.
- Provider rate limits.

RULES:

Do not continuously consume model tokens.

Use task-state events where possible.

Only request model reasoning when an actual
decision or intervention is necessary.

REPORT:

- Current task state.
- Stalled agents.
- Blocking dependencies.
- Required intervention.
- Recommended next action.

33. Quy chuẩn giao nhiệm vụ

Mỗi Worker phải nhận một brief.

Mẫu:

# TASK BRIEF

TASK ID:
TASK TITLE:

OBJECTIVE:

[What must be accomplished]

PROJECT CONTEXT:

[Relevant technical context]

OWNS:

[Files or directories]

MUST NOT TOUCH:

[Restricted files]

DEPENDENCIES:

[Tasks or modules required]

IMPLEMENTATION REQUIREMENTS:

[Detailed requirements]

ACCEPTANCE CRITERIA:

[Observable completion conditions]

TEST COMMANDS:

[Commands]

REPORT FORMAT:

[Expected report]

Không giao các nhiệm vụ kiểu:

Improve the backend.

Phải chỉ rõ mục tiêu và phạm vi.


---

PHẦN VII. CẤU TRÚC PROJECT HOÀN CHỈNH

34. Kiến trúc thư mục

Đề xuất cấu trúc dự án Swarm:

pi-swarm/
│
├── README.md
├── LICENSE
├── package.json
├── tsconfig.json
│
├── .pi/
│   │
│   ├── settings.json
│   ├── SYSTEM.md
│   ├── APPEND_SYSTEM.md
│   │
│   ├── extensions/
│   │   ├── swarm.ts
│   │   ├── task-board.ts
│   │   ├── agent-manager.ts
│   │   ├── verification-gate.ts
│   │   ├── concurrency-manager.ts
│   │   ├── recovery.ts
│   │   └── audit-log.ts
│   │
│   ├── skills/
│   │   ├── swarm/
│   │   │   └── SKILL.md
│   │   │
│   │   ├── repository-audit/
│   │   │   └── SKILL.md
│   │   │
│   │   ├── parallel-coding/
│   │   │   └── SKILL.md
│   │   │
│   │   ├── code-review/
│   │   │   └── SKILL.md
│   │   │
│   │   ├── testing/
│   │   │   └── SKILL.md
│   │   │
│   │   └── git-integration/
│   │       └── SKILL.md
│   │
│   ├── prompts/
│   │   ├── plan.md
│   │   ├── audit.md
│   │   ├── swarm.md
│   │   ├── optimize.md
│   │   ├── migration.md
│   │   └── verify.md
│   │
│   └── swarm/
│       ├── config.json
│       │
│       ├── agents/
│       │   ├── coordinator.md
│       │   ├── scout.md
│       │   ├── worker.md
│       │   ├── reviewer.md
│       │   ├── verifier.md
│       │   └── monitor.md
│       │
│       ├── workflows/
│       │   ├── audit.json
│       │   ├── parallel-implementation.json
│       │   ├── pipeline.json
│       │   └── migration.json
│       │
│       └── schemas/
│           ├── task.schema.json
│           ├── message.schema.json
│           ├── report.schema.json
│           └── verification.schema.json
│
├── src/
│   ├── core/
│   │   ├── coordinator.ts
│   │   ├── task-manager.ts
│   │   ├── dependency-graph.ts
│   │   ├── scheduler.ts
│   │   └── lifecycle.ts
│   │
│   ├── board/
│   │   ├── board.ts
│   │   ├── task-store.ts
│   │   ├── message-store.ts
│   │   └── event-store.ts
│   │
│   ├── agents/
│   │   ├── agent-definition.ts
│   │   ├── agent-registry.ts
│   │   ├── agent-launcher.ts
│   │   └── agent-result.ts
│   │
│   ├── execution/
│   │   ├── parallel-executor.ts
│   │   ├── pipeline-executor.ts
│   │   ├── retry-manager.ts
│   │   └── timeout-manager.ts
│   │
│   ├── verification/
│   │   ├── review-engine.ts
│   │   ├── test-runner.ts
│   │   ├── evidence-validator.ts
│   │   └── acceptance-gate.ts
│   │
│   ├── git/
│   │   ├── worktree-manager.ts
│   │   ├── diff-inspector.ts
│   │   ├── branch-manager.ts
│   │   └── integration-manager.ts
│   │
│   ├── provider/
│   │   ├── model-policy.ts
│   │   ├── quota-manager.ts
│   │   └── rate-limit-manager.ts
│   │
│   └── utils/
│       ├── logger.ts
│       ├── filesystem.ts
│       ├── validation.ts
│       └── time.ts
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── fixtures/
│   └── e2e/
│
├── docs/
│   ├── architecture.md
│   ├── agent-protocol.md
│   ├── task-lifecycle.md
│   ├── provider-setup.md
│   └── troubleshooting.md
│
└── .gitignore

Phân biệt hai tầng

Tầng Pi Configuration:

.pi/

Chứa extension, skill, prompt, cấu hình và định nghĩa Agent.

Tầng Swarm Runtime:

src/

Chứa logic điều phối, quản lý task, lưu trữ, kiểm chứng và phục hồi.

Không nên đặt toàn bộ logic điều phối phức tạp vào một file extension duy nhất.

Tuy nhiên, cũng không nên xây dựng các tầng runtime không cần thiết nếu pi-subagents đã cung cấp chức năng tương ứng.

35. Pi Settings

Ví dụ:

.pi/settings.json

{
  "packages": [
    "npm:pi-subagents"
  ],
  "extensions": [
    ".pi/extensions"
  ],
  "skills": [
    ".pi/skills"
  ],
  "prompts": [
    ".pi/prompts"
  ],
  "enableSkillCommands": true
}

Cấu hình thực tế phải được đối chiếu với phiên bản Pi cài đặt, đặc biệt khi khai báo package và các resource path.

Pi hỗ trợ resource riêng ở cấp user và project; project-level resources được lưu trong .pi.

36. System Instructions

.pi/SYSTEM.md

# PI SWARM SYSTEM

You are operating inside a structured
multi-agent software engineering environment.

Your responsibilities depend on your assigned role.

Follow project instructions.

Respect task ownership.

Respect file boundaries.

Never fabricate tool results.

Never claim that a command succeeded without
observing its actual result.

Never remove tests to hide implementation failures.

Use the configured free OpenAI-compatible model.

Do not request paid provider services.

Delegate only when the task benefits from delegation.

Require independent verification for implementation tasks.

Keep reports concise, factual and evidence-based.

If uncertain, identify the uncertainty.

If blocked, stop and report the blocker.

37. Skill System

Skills được sử dụng để cung cấp quy trình chuyên biệt.

Ví dụ:

.pi/skills/swarm/SKILL.md

---
name: swarm
description: Coordinate multi-agent software engineering tasks using Pi subagents, task ownership, parallel execution and independent verification.
---

# Swarm Skill

Use this skill when a task contains multiple
independent software engineering workstreams.

## Workflow

1. Inspect the repository.
2. Build an execution plan.
3. Identify independent tasks.
4. Identify dependencies.
5. Assign ownership.
6. Launch suitable subagents.
7. Track reports.
8. Integrate changes.
9. Run reviewers.
10. Run final verification.
11. Produce the final report.

## Rules

- Do not over-parallelize.
- Do not create unnecessary agents.
- Do not allow overlapping ownership.
- Use separate worktrees when appropriate.
- Require evidence.
- Preserve existing tests.
- Never report unverified success.

38. Prompt Templates

Ví dụ:

.pi/prompts/swarm.md

Coordinate a verified Pi Agent Swarm.

Objective:
{{objective}}

Repository:
{{repository}}

Requirements:
{{requirements}}

Constraints:
{{constraints}}

Verification:
{{verification}}

Inspect the repository first.

Create an execution plan.

Assign independent tasks.

Use Pi subagents.

Track all task states.

Require independent review and verification.

Do not claim completion without evidence.

Trong đó, các biến là đầu vào cần cung cấp khi gọi prompt template.


---

PHẦN VIII. QUẢN LÝ WORKSPACE VÀ GIT WORKTREE

39. Vấn đề khi nhiều Agent cùng sửa repository

Giả sử:

Worker A -> src/auth/
Worker B -> src/payment/
Worker C -> src/inventory/

Nếu mỗi Worker có quyền sửa toàn bộ repository, có thể xảy ra:

- Ghi đè thay đổi.
- Xung đột file.
- Sửa nhầm module.
- Làm mất thay đổi của Worker khác.
- Không xác định được nguồn gốc lỗi.

Đây là vấn đề phải giải quyết trước khi mở rộng số Worker.

40. Workspace Strategy

Có ba chế độ.

Mode A – Shared Workspace

Tất cả Agent dùng cùng một repository.

Phù hợp với:

- Read-only audit.
- Nghiên cứu.
- Những task không chỉnh sửa file.
- Công việc có phạm vi file hoàn toàn tách biệt và được kiểm soát.

Không nên sử dụng mặc định cho nhiều Worker cùng triển khai code.

Mode B – Separate Git Worktrees

Mỗi Worker có một Git Worktree riêng.

project/
│
├── main/
│
├── .worktrees/
│   ├── worker-backend/
│   ├── worker-frontend/
│   ├── worker-database/
│   └── worker-tests/
│
└── .git/

Lợi ích:

- Cô lập thay đổi.
- Giảm xung đột.
- Dễ xem diff.
- Có thể kiểm tra từng branch.
- Có thể tích hợp từng phần.

Package pi-subagents cung cấp cơ chế thực thi Subagent và workflow; nếu cần worktree isolation, có thể tích hợp một WorkspaceProvider phù hợp hoặc tự quản lý bằng Git. Đây là chức năng phải cấu hình riêng, không nên mặc định rằng mọi child session đều tự có worktree.

Mode C – Branch per Worker

Mỗi Worker làm việc trên một branch.

Ví dụ:

main
 |
 +-- feature/auth
 |
 +-- feature/payment
 |
 +-- feature/inventory

Phù hợp với dự án có quy trình Git rõ ràng.

41. Git Worktree Workflow

Tạo worktree:

git worktree add \
  .worktrees/worker-auth \
  -b agent/worker-auth \
  HEAD

Kiểm tra:

git worktree list

Kiểm tra diff:

git -C .worktrees/worker-auth diff

Kiểm tra trạng thái:

git -C .worktrees/worker-auth status

Sau khi được review, tích hợp thay đổi theo chính sách Git của dự án.

Ví dụ:

git merge --no-ff agent/worker-auth

Sau khi đã xử lý và lưu kết quả:

git worktree remove .worktrees/worker-auth

Không xóa worktree trước khi xác nhận những thay đổi cần thiết đã được lưu hoặc tích hợp.

42. Quy tắc tích hợp

Coordinator phải kiểm tra:

1. Branch có đúng task không?
2. Diff có đúng phạm vi không?
3. Có sửa file ngoài ownership không?
4. Có xóa file ngoài yêu cầu không?
5. Có sửa test bất thường không?
6. Có conflict không?
7. Có thay đổi public API không?
8. Có thể chạy test độc lập không?

Chỉ tích hợp sau khi các điều kiện cần thiết được xác nhận.


---

PHẦN IX. QUY TRÌNH THỰC THI SWARM HOÀN CHỈNH

43. Giai đoạn 1 – Nhận yêu cầu

Người dùng đưa ra mục tiêu.

Ví dụ:

Build a complete authentication system.

Requirements:

- Registration.
- Login.
- Password reset.
- JWT authentication.
- Refresh tokens.
- Database integration.
- API tests.
- Security review.

Coordinator không được lập tức tạo hàng loạt Worker.

Đầu tiên phải xác định phạm vi và hiểu dự án.

44. Giai đoạn 2 – Repository Discovery

Khởi chạy Scout.

Use scout to inspect the repository.

Identify:

- Project architecture.
- Languages and frameworks.
- Application entry points.
- Authentication-related files.
- Database structure.
- Existing API patterns.
- Relevant tests.
- Dependencies.
- Implementation constraints.

Read-only.

Do not modify files.

Return an evidence-based report.

Sau khi Scout hoàn thành, Coordinator phân tích báo cáo.

45. Giai đoạn 3 – Planning

Coordinator tạo:

.pi-swarm/plans/execution-plan.md

Ví dụ:

# Authentication Implementation Plan

## Objective

Implement complete authentication.

## Tasks

### TASK-001

Database authentication schema.

Owner:
database-worker

### TASK-002

Authentication backend API.

Owner:
backend-worker

Dependencies:
TASK-001

### TASK-003

Authentication frontend.

Owner:
frontend-worker

Dependencies:
TASK-002

### TASK-004

Authentication tests.

Owner:
testing-worker

Dependencies:
TASK-001
TASK-002

### TASK-005

Security review.

Owner:
reviewer

Dependencies:
TASK-001
TASK-002
TASK-004

46. Giai đoạn 4 – Dependency Graph

Không phải tất cả task đều có thể chạy song song.

Ví dụ:

flowchart TD
    A[Repository Discovery] --> B[Database Design]
    B --> C[Database Implementation]
    C --> D[Backend API]
    D --> E[Frontend Integration]
    C --> F[Database Tests]
    D --> G[API Tests]
    E --> H[Integration Tests]
    F --> I[Final Verification]
    G --> I
    H --> I
    I --> J[Completion]

Các nhiệm vụ có dependency phải chờ đúng điều kiện đầu vào.

47. Giai đoạn 5 – Khởi chạy Worker

Coordinator sử dụng Pi Subagents để giao nhiệm vụ.

Ví dụ yêu cầu:

Start parallel workers for:

1. Database implementation.
2. Independent API test design.
3. Authentication documentation.

Do not start frontend integration until
the API contract is established.

Each worker must have explicit file ownership.

Return structured reports.

Khi database schema đã được thống nhất, mới giao các phần phụ thuộc cho Backend.

48. Giai đoạn 6 – Worker thực thi

Worker:

1. Đọc file.
2. Hiểu convention.
3. Chỉnh sửa code.
4. Viết test.
5. Chạy test.
6. Kiểm tra diff.
7. Báo cáo.

Worker không được tự đánh dấu toàn bộ dự án hoàn thành.

49. Giai đoạn 7 – Review

Reviewer nhận:

- Task brief.
- Acceptance criteria.
- Git diff.
- Các file đã sửa.
- Kết quả test.

Reviewer không nhận lời tự đánh giá của Worker làm bằng chứng duy nhất.

Reviewer phải tự kiểm tra.

50. Giai đoạn 8 – Rework

Nếu Reviewer từ chối:

REVIEW RESULT: REJECTED

Findings:

1. Missing refresh token expiration validation.
2. Invalid input handling incomplete.
3. Missing authentication failure tests.

Required action:

Return to backend-worker.

Fix only the reported issues.

Preserve existing tests.

Run the required test suite again.

Coordinator cập nhật Task Board.

51. Giai đoạn 9 – Verification

Verifier kiểm tra toàn bộ:

npm run typecheck
npm run lint
npm test
npm run build

Các lệnh trên chỉ là ví dụ. Phải sử dụng đúng script tồn tại trong repository.

Verifier ghi lại:

- Exit code.
- Actual output.
- Test count.
- Failed test count.
- Build status.

Không được giả định mọi dự án đều có bốn script trên.

52. Giai đoạn 10 – Integration

Coordinator:

1. Kiểm tra tất cả Worker đã bàn giao.
2. Kiểm tra branch.
3. Kiểm tra diff.
4. Tích hợp các thay đổi.
5. Chạy test toàn repository.
6. Kiểm tra regression.
7. Gọi Verifier lần cuối.

53. Giai đoạn 11 – Final Report

Báo cáo phải chứa:

# SWARM COMPLETION REPORT

## Objective

...

## Completed Tasks

...

## Modified Files

...

## Build

...

## Tests

...

## Review

...

## Verification

PASS / FAIL / UNVERIFIED

## Remaining Issues

...

## Final Status

COMPLETED / PARTIAL / BLOCKED

Chỉ được sử dụng COMPLETED khi các tiêu chí bắt buộc đã được xác nhận.


---

PHẦN X. QUẢN LÝ FREE MODEL, QUOTA VÀ CONCURRENCY

54. Điểm khác biệt lớn nhất khi chỉ dùng Free Model

Trong hệ thống thương mại, có thể tăng chi phí để tăng số Worker.

Trong kiến trúc này, chúng ta không làm như vậy.

Giới hạn của Swarm là giới hạn của provider miễn phí.

Các giới hạn thường gặp:

- Request per minute.
- Token per minute.
- Concurrent requests.
- Daily quota.
- Context window.
- Maximum output tokens.
- Timeout.
- Tool calling limitations.

Vì vậy, phải xây dựng Scheduler có khả năng điều tiết.

55. Concurrency Manager

Không nên khởi chạy 20 Worker cùng lúc khi provider chỉ cho phép một số lượng request đồng thời nhỏ.

Cấu hình:

{
  "execution": {
    "maxConcurrentAgents": 3,
    "maxConcurrentRequests": 2,
    "maxRetries": 2,
    "taskTimeoutSeconds": 900,
    "retryBackoffSeconds": [
      5,
      15
    ]
  }
}

Đây là giá trị khởi đầu minh họa, không phải giới hạn của một provider cụ thể.

Phải điều chỉnh theo quota thật.

Cơ chế hoạt động

TASK QUEUE
    |
    v
SCHEDULER
    |
    v
QUOTA CHECK
    |
    +---- AVAILABLE ----> START AGENT
    |
    +---- LIMITED ------> WAIT
    |
    +---- EXHAUSTED ----> PAUSE

56. Rate Limit Handling

Các trường hợp:

Lỗi	Cách xử lý

HTTP 429	Chờ theo retry policy
HTTP 500	Retry có giới hạn
HTTP 502	Retry nếu phù hợp
HTTP 503	Backoff
Timeout	Kiểm tra request và retry
Invalid API Key	Dừng, yêu cầu sửa cấu hình
Invalid Model	Dừng, kiểm tra model ID
Unsupported Tool Call	Chuyển sang model/provider đã xác minh
Context Overflow	Rút gọn context có kiểm soát
Quota Exhausted	Pause và chờ quota


Không retry vô hạn.

57. Model Usage Policy

Cùng một model đảm nhiệm các vai trò khác nhau.

Tuy nhiên, nên điều chỉnh độ dài công việc:

Agent	Cách sử dụng

Coordinator	Reasoning và lập kế hoạch
Scout	Context tập trung
Worker	Prompt ngắn, task rõ
Reviewer	Diff và acceptance criteria
Verifier	Commands và evidence
Monitor	Chỉ xử lý khi có sự kiện


Không yêu cầu tất cả Agent tạo báo cáo dài hàng nghìn token.

Báo cáo phải đủ thông tin để xác minh, nhưng không cần lặp lại toàn bộ nội dung code.

58. Context Management

Mỗi Worker chỉ nên nhận:

- Task brief.
- Phần kiến trúc liên quan.
- Các file cần thiết.
- Dependency liên quan.
- Tiêu chí hoàn thành.

Không nên gửi toàn bộ lịch sử của Coordinator cho mọi Worker.

Khi Worker hoàn thành, chỉ gửi báo cáo và bằng chứng cần thiết về Coordinator.

Context Budget

Ví dụ phân bổ logic:

Thành phần	Mức ưu tiên context

Task requirements	Rất cao
Relevant source files	Rất cao
Project conventions	Cao
Dependencies	Cao
Unrelated source files	Thấp
Entire conversation history	Không cần thiết


59. Free Model Failure Recovery

Khi provider tạm thời không phản hồi:

ACTIVE
  |
  v
REQUEST FAILED
  |
  v
CLASSIFY ERROR
  |
  +---- TEMPORARY
  |        |
  |        v
  |      BACKOFF
  |        |
  |        v
  |      RETRY
  |
  +---- QUOTA
  |        |
  |        v
  |      WAITING
  |
  +---- CONFIGURATION
  |        |
  |        v
  |      BLOCKED
  |
  +---- MODEL LIMITATION
           |
           v
         BLOCKED

Phải bảo toàn:

- Task ID.
- Session ID.
- Working directory.
- Git branch.
- Các file đã sửa.
- Báo cáo gần nhất.
- Checkpoint.

Không được xóa kết quả chỉ vì một request thất bại.


---

PHẦN XI. KIỂM CHỨNG VÀ CHẤT LƯỢNG

60. Tại sao cần Verifier riêng?

Một Agent tự tuyên bố code của mình đúng không phải là bằng chứng đủ mạnh.

Cần một lớp kiểm chứng độc lập.

Trong kiến trúc một model, Reviewer vẫn sử dụng cùng model nhưng có:

- Session độc lập.
- Prompt độc lập.
- Góc nhìn chuyên biệt.
- Quyền hạn chỉ đọc.
- Không nhận kết luận tự đánh giá của Worker trước khi kiểm tra.

Điều này giúp giảm sự phụ thuộc vào đánh giá của chính Agent thực thi.

Tuy nhiên, nó không loại bỏ được các lỗi chung do model, dữ liệu hoặc prompt. Các kiểm thử xác định và công cụ phân tích tĩnh vẫn rất quan trọng.

61. Ba tầng Verification

Tầng 1 – Static Verification

Kiểm tra:

- Syntax.
- Type checking.
- Lint.
- Dependency.
- Import.
- Formatting.

Tầng 2 – Behavioral Verification

Kiểm tra:

- Unit tests.
- Integration tests.
- API tests.
- End-to-end tests.
- Runtime behavior.

Tầng 3 – Architectural Verification

Kiểm tra:

- Public API.
- Module boundaries.
- Data flow.
- Dependency direction.
- Backward compatibility.
- Security.
- Performance.

62. Evidence-based Verification

Không chấp nhận:

Everything works.

Phải có:

Command:
npm test

Exit code:
0

Output:
All 142 tests passed.

Files:
src/auth/login.ts
tests/auth/login.test.ts

Các giá trị trên chỉ là ví dụ minh họa.

63. Acceptance Gate

Một task được chấp nhận khi:

[ ] Requirements satisfied
[ ] Ownership respected
[ ] Diff reviewed
[ ] Tests executed
[ ] Required tests passed
[ ] No blocking findings
[ ] Evidence recorded

Nếu một điều kiện bắt buộc chưa xác minh:

STATUS: UNVERIFIED

Không được tự chuyển thành PASS.

64. Test Integrity

Một nguyên tắc đặc biệt quan trọng:

Không được làm cho test xanh bằng cách làm yếu test.

Các hành vi bị cấm:

- Xóa assertion.
- Skip test để che lỗi.
- Thay expected value tùy tiện.
- Bỏ qua test thất bại.
- Thay đổi cấu hình để che lỗi.
- Báo cáo test thành công khi chưa chạy.

Nếu test cũ không còn phù hợp với yêu cầu mới, phải có giải thích và được Coordinator chấp thuận.

65. Reviewer và Verifier có thể chạy song song không?

Có, nếu cả hai chỉ đọc.

CHANGED CODE
                      |
             +--------+--------+
             |                 |
             v                 v
          REVIEWER          VERIFIER
             |                 |
             v                 v
        CODE FINDINGS       TEST RESULTS
             |                 |
             +--------+--------+
                      |
                      v
                  COORDINATOR

Nếu Reviewer yêu cầu chỉnh sửa, kết quả Verification trước đó có thể mất hiệu lực.

Sau khi sửa code, phải chạy lại các kiểm tra liên quan.


---

PHẦN XII. TÍNH BỀN VỮNG VÀ PHỤC HỒI

66. Persistent Task State

Một hệ thống Swarm thực tế không thể chỉ phụ thuộc vào nội dung hội thoại.

Nếu Pi đóng, terminal bị ngắt hoặc model hết quota, hệ thống vẫn cần biết:

- Đang làm gì.
- Đã làm đến đâu.
- Agent nào đã hoàn thành.
- Agent nào đang chờ.
- Những thay đổi nào chưa tích hợp.
- Những kiểm tra nào chưa chạy.

Do đó, Task Board phải được lưu ra filesystem.

67. Checkpoint

Sau mỗi giai đoạn quan trọng:

.pi-swarm/checkpoints/

Ví dụ:

checkpoint-001-discovery.json
checkpoint-002-planning.json
checkpoint-003-implementation.json
checkpoint-004-review.json
checkpoint-005-verification.json

Checkpoint phải chứa:

- Task states.
- Agent reports.
- Git branch.
- Changed files.
- Last known verification.
- Remaining tasks.

68. Recovery Workflow

Khi khởi động lại:

START PI
   |
   v
LOAD SWARM STATE
   |
   v
LOAD TASK BOARD
   |
   v
INSPECT GIT STATUS
   |
   v
CHECK WORKER RESULTS
   |
   v
IDENTIFY INTERRUPTED TASKS
   |
   v
RESUME OR REASSIGN
   |
   v
CONTINUE EXECUTION

Không tự động chạy lại toàn bộ task.

Phải xác định trạng thái thực tế trước.

69. Idempotency

Các thao tác có thể được gọi lại phải có khả năng tránh tạo ra kết quả trùng lặp ngoài ý muốn.

Ví dụ:

- Không tạo migration trùng.
- Không tạo file trùng.
- Không merge cùng một branch nhiều lần.
- Không gửi cùng một task nhiều lần.
- Không tạo nhiều Agent thực thi cùng một task.

Sử dụng:

task_id
execution_id
agent_id
attempt_id

Để phân biệt từng lần thực thi.

70. Agent Lifecycle

CREATED
   |
   v
READY
   |
   v
RUNNING
   |
   +----> WAITING
   |         |
   |         v
   |       RUNNING
   |
   +----> FAILED
   |
   v
REPORTED
   |
   v
FINISHED

Phải phân biệt:

- Waiting: còn khả năng tiếp tục.
- Failed: lần thực thi thất bại.
- Finished: đã kết thúc.
- Killed: bị dừng chủ động.

Không đồng nhất các trạng thái này.


---

PHẦN XIII. TRIỂN KHAI CÁC WORKFLOW CHUYÊN BIỆT

71. Workflow 1 – Read-only Repository Audit

Mục tiêu: Kiểm toán toàn bộ repository mà không sửa bất kỳ file nào.

Phân công:

Agent	Nhiệm vụ

Scout	Khảo sát repository
Test Auditor	Kiểm tra test
Architecture Auditor	Kiểm tra kiến trúc
Dependency Auditor	Kiểm tra dependency
Documentation Auditor	Kiểm tra tài liệu
Reviewer	Đối chiếu phát hiện
Coordinator	Tổng hợp


Quy trình:

Repository
    |
    v
   SCOUT
    |
    v
  DISCOVERY
    |
    +----------+----------+
    |          |          |
    v          v          v
  TEST       ARCH       DEPENDENCY
 AUDITOR    AUDITOR      AUDITOR
    |          |          |
    +----------+----------+
               |
               v
            REVIEWER
               |
               v
             REPORT

Prompt:

Perform a complete read-only repository audit.

Create independent investigation tasks for:

1. Architecture.
2. Tests.
3. Dependencies.
4. Documentation.
5. Build configuration.

Constraints:

- Do not modify any files.
- Do not install dependencies.
- Do not delete files.
- Do not invent findings.
- Every finding must contain a file path.
- Include line numbers when applicable.
- Include evidence.

The reviewer must independently check the findings.

Return a prioritized audit report.

72. Workflow 2 – Parallel Implementation

Mục tiêu: Xây dựng một hệ thống có nhiều module độc lập.

Ví dụ:

COORDINATOR
    |
    +-- Backend Worker
    |
    +-- Frontend Worker
    |
    +-- Database Worker
    |
    +-- Documentation Worker
    |
    +-- Testing Worker

Điều kiện:

- File ownership tách biệt.
- API contract được thống nhất.
- Dependency được xác định.
- Mỗi Worker có acceptance criteria.
- Có integration stage.

Prompt:

Implement the requested application using
a Pi Agent Swarm.

First inspect the repository.

Create a technical implementation plan.

Divide the implementation into independent tasks.

For every worker specify:

- Task ID.
- Objective.
- Ownership.
- Restricted paths.
- Dependencies.
- Acceptance criteria.
- Test commands.

Use parallel execution only for independent work.

Do not allow workers to modify overlapping files.

After implementation:

1. Review all changes.
2. Integrate completed work.
3. Run full tests.
4. Run final verification.

Use the configured free OpenAI-compatible model.

73. Workflow 3 – Multi-package Bug Repair

Mục tiêu: Sửa lỗi trên nhiều package.

Quy trình:

RUN TESTS
    |
    v
COLLECT FAILURES
    |
    v
GROUP BY PACKAGE
    |
    v
CREATE WORKERS
    |
    v
PARALLEL FIXES
    |
    v
PACKAGE REVIEW
    |
    v
FULL TEST SUITE
    |
    v
VERIFICATION

Prompt:

Run the repository test suite.

Group failures by package.

Create one worker for each independent package.

Each worker must:

1. Identify the root cause.
2. Inspect the relevant source.
3. Fix the actual defect.
4. Preserve existing test assertions.
5. Add regression coverage.
6. Run package-level tests.
7. Report modified files.

After all workers finish:

- Inspect all diffs.
- Run the complete test suite.
- Run type checking.
- Run build.
- Verify that no tests were weakened.

Do not mark completion if required tests fail.

74. Workflow 4 – Performance Optimization

Mục tiêu: Tối ưu hiệu năng nhưng không làm sai chức năng.

Phân công:

Agent	Nhiệm vụ

Performance Scout	Tìm điểm nghẽn
Algorithm Worker	Tối ưu thuật toán
Database Worker	Tối ưu truy vấn
Memory Worker	Phân tích sử dụng bộ nhớ
Benchmark Agent	Đo hiệu năng
Reviewer	Kiểm tra độ chính xác
Verifier	Kiểm tra regression


Quy trình:

1. Đo baseline.
2. Xác định bottleneck.
3. Đề xuất phương án.
4. Chọn các phương án độc lập.
5. Thực hiện tối ưu.
6. Chạy benchmark.
7. Chạy test.
8. So sánh.
9. Chọn kết quả tốt nhất.

Không chấp nhận kết quả chỉ vì code ngắn hơn hoặc có vẻ nhanh hơn.

75. Workflow 5 – Architecture Refactoring

Mục tiêu: Chuyển đổi kiến trúc một hệ thống lớn.

Đây là trường hợp cần phối hợp giữa Pipeline và Swarm.

DISCOVERY
    |
    v
ARCHITECTURE PLAN
    |
    v
APPROVAL
    |
    v
MODULE MIGRATION
    |
    +---- MODULE A
    |
    +---- MODULE B
    |
    +---- MODULE C
    |
    v
INTEGRATION
    |
    v
REGRESSION TEST
    |
    v
VERIFICATION

Nguyên tắc:

- Không migration tất cả module cùng lúc.
- Phải giữ tương thích giữa các module.
- Có checkpoint sau mỗi giai đoạn.
- Có rollback strategy.
- Không thay đổi public contracts ngoài kế hoạch.

76. Workflow 6 – Greenfield Project

Mục tiêu: Xây dựng dự án mới từ thư mục trống.

Các Agent:

1. Requirements Analyst.
2. Architecture Designer.
3. Database Designer.
4. Backend Worker.
5. Frontend Worker.
6. Testing Worker.
7. Reviewer.
8. Verifier.

Không nên cho Backend và Frontend tự phát triển các API contract khác nhau.

Phải có một bản specification chung trước khi triển khai song song.

77. Workflow 7 – Security Audit

Mục tiêu: Đánh giá bảo mật codebase.

Các Agent:

Agent	Phạm vi

Authentication Auditor	Authentication
Authorization Auditor	Authorization
Input Validation Auditor	Validation
Dependency Auditor	Dependencies
Configuration Auditor	Configuration
Reviewer	Kiểm tra phát hiện
Verifier	Xác nhận bằng chứng


Mặc định chỉ đọc.

Các phát hiện phải được phân loại theo mức độ nghiêm trọng và có bằng chứng.

78. Workflow 8 – Best-of-N Code Optimization

Chạy nhiều phương án độc lập.

Ví dụ:

COORDINATOR
                         |
             +-----------+-----------+
             |           |           |
             v           v           v
           TRY A       TRY B       TRY C
             |           |           |
             v           v           v
          RESULT A    RESULT B    RESULT C
             |           |           |
             +-----------+-----------+
                         |
                         v
                      JUDGE
                         |
                         v
                      BENCHMARK
                         |
                         v
                    BEST RESULT

Điều kiện:

- Mỗi phương án sử dụng workspace riêng.
- Không xem trước phương án của nhau.
- Cùng tiêu chí benchmark.
- Cùng bộ kiểm thử.
- Không sửa test để tăng điểm.
- Chọn phương án tốt nhất trong các phương án thực sự đạt yêu cầu.

Nếu tất cả phương án đều thất bại, không được chọn một phương án chỉ vì nó ít lỗi hơn.


---

PHẦN XIV. PI EXTENSIONS VÀ XÂY DỰNG SWARM RUNTIME

79. Khi nào cần Extension riêng?

Không phải mọi chức năng đều cần tự viết.

Phân chia:

Chức năng	Giải pháp

Model connection	models.json
Agent execution	pi-subagents
Agent prompts	Markdown
Skills	Pi Skills
Task Board	Swarm extension
Custom commands	Pi Extension
Verification gate	Swarm extension
Audit logs	Swarm extension
Persistent state	Filesystem
Git worktrees	Git + Workspace integration
Quota management	Swarm Scheduler


Đây là nguyên tắc quan trọng: tận dụng năng lực sẵn có của Pi, chỉ tự phát triển phần còn thiếu.

80. Kiến trúc Extension

Một Extension có thể:

- Đăng ký custom tool.
- Đăng ký slash command.
- Theo dõi lifecycle.
- Can thiệp tool calls.
- Đưa dữ liệu vào context.
- Lưu trạng thái session.
- Tạo giao diện TUI.

Đây là cơ sở để triển khai những lệnh riêng như:

/swarm
/swarm-status
/swarm-plan
/swarm-review
/swarm-verify
/swarm-resume
/swarm-stop

Các lệnh trên là tên lệnh đề xuất cho hệ thống của chúng ta, không phải lệnh mặc định của Pi.

Pi hỗ trợ đăng ký command và tool thông qua Extension API.

81. Các Extension cần xây dựng

81.1. swarm.ts

Chức năng:

- Nhận lệnh /swarm.
- Khởi tạo Swarm.
- Gửi yêu cầu lập kế hoạch.
- Điều phối Task Manager.
- Theo dõi trạng thái.

81.2. task-board.ts

Chức năng:

- Tạo task.
- Giao task.
- Cập nhật trạng thái.
- Lưu báo cáo.
- Kiểm tra dependency.
- Tìm task bị block.

81.3. agent-manager.ts

Chức năng:

- Đăng ký Agent.
- Khởi chạy Subagent.
- Quản lý Agent ID.
- Quản lý session.
- Thu thập kết quả.
- Dừng Agent.

81.4. verification-gate.ts

Chức năng:

- Nhận kết quả review.
- Kiểm tra acceptance criteria.
- Kiểm tra test evidence.
- Quyết định PASS hoặc FAIL.
- Không cho phép hoàn thành nếu còn điều kiện bắt buộc chưa xác minh.

81.5. concurrency-manager.ts

Chức năng:

- Giới hạn số Agent.
- Quản lý request.
- Điều tiết concurrency.
- Xử lý rate limit.
- Quản lý retry.

81.6. recovery.ts

Chức năng:

- Đọc checkpoint.
- Phát hiện task gián đoạn.
- Kiểm tra trạng thái Git.
- Khôi phục task.
- Tránh thực thi trùng.

81.7. audit-log.ts

Chức năng:

- Ghi sự kiện.
- Ghi Agent ID.
- Ghi Task ID.
- Ghi trạng thái.
- Ghi kết quả verification.
- Ghi thời gian thực thi.

82. Extension Lifecycle

PI START
   |
   v
LOAD EXTENSIONS
   |
   v
INITIALIZE SWARM
   |
   v
REGISTER COMMANDS
   |
   v
REGISTER TOOLS
   |
   v
LOAD TASK BOARD
   |
   v
RESTORE CHECKPOINT
   |
   v
READY

Khi người dùng gọi:

/swarm

Extension thực hiện:

INPUT
  |
  v
PARSE REQUEST
  |
  v
CREATE EXECUTION
  |
  v
DISCOVERY
  |
  v
PLAN
  |
  v
DELEGATE
  |
  v
TRACK
  |
  v
VERIFY
  |
  v
REPORT

83. Nguyên tắc triển khai TypeScript Extension

Không nên viết một extension quá lớn.

Phân chia:

extensions/
    swarm.ts
    commands.ts
    tools.ts
    events.ts

Các extension chỉ đóng vai trò adapter giữa Pi và Swarm Runtime.

Business logic nên nằm trong:

src/

Ví dụ:

Pi Command
    |
    v
Swarm Extension
    |
    v
Coordinator Service
    |
    +-- Task Manager
    |
    +-- Agent Manager
    |
    +-- Scheduler
    |
    +-- Verification Engine

Lưu ý về API

Pi Extension API thay đổi theo phiên bản. Khi viết implementation thực tế, phải đối chiếu type definitions của đúng phiên bản Pi đang cài, đặc biệt là:

- ExtensionAPI.
- registerTool.
- registerCommand.
- on.
- appendEntry.
- ctx.ui.
- Session Manager.

Không nên lấy code extension từ một phiên bản cũ rồi mặc định nó tương thích với phiên bản mới.

Tài liệu:

Pi Extensions API (https://docs.pi.dev/latest/extensions)


---

PHẦN XV. CÁC CASE STUDY TRIỂN KHAI

84. Case Study 1 – Kiểm toán repository lớn

Giả sử repository có:

- 1.000 source files.
- 100 test files.
- 20 packages.
- Nhiều tài liệu.
- Nhiều dependency.

Không giao tất cả cho một Agent.

Phân công:

COORDINATOR
    |
    +-- PACKAGE AUDITOR
    |
    +-- TEST AUDITOR
    |
    +-- DEPENDENCY AUDITOR
    |
    +-- DOCUMENTATION AUDITOR
    |
    +-- ARCHITECTURE AUDITOR
    |
    +-- REVIEWER

Tất cả Auditor chỉ đọc.

Đầu ra:

repository-audit.md

Bao gồm:

- Tổng quan kiến trúc.
- Những vấn đề phát hiện.
- File liên quan.
- Bằng chứng.
- Mức độ ưu tiên.
- Đề xuất cải thiện.

85. Case Study 2 – Xây dựng ERP Modular Monolith

Mục tiêu: Xây dựng hệ thống ERP có nhiều module.

Phân công:

Agent	Module

Core Architect	Kiến trúc tổng thể
Identity Worker	User Management
Finance Worker	Finance
Inventory Worker	Inventory
Sales Worker	Sales
Audit Worker	Audit Compliance
API Worker	Gateway
Test Worker	Testing
Verifier	Kiểm chứng


Đặc biệt phải thống nhất:

- Domain contracts.
- Module boundaries.
- Database ownership.
- API contracts.
- Shared infrastructure.
- Event conventions.
- Transaction boundaries.

Không để mỗi Worker tự thiết kế một kiến trúc riêng.

Coordinator phải phê duyệt specification chung trước khi mở rộng triển khai song song.

86. Case Study 3 – Chuyển đổi hệ thống cũ

Ví dụ: Chuyển một hệ thống WinForms cũ sang nền tảng .NET hiện đại.

Phân công:

- Legacy Analyzer.
- Database Analyzer.
- Business Logic Mapper.
- API Designer.
- Migration Worker.
- Test Worker.
- Compatibility Reviewer.

Quy trình:

LEGACY DISCOVERY
       |
       v
BUSINESS LOGIC MAPPING
       |
       v
TARGET ARCHITECTURE
       |
       v
MODULE MIGRATION
       |
       v
DATA VALIDATION
       |
       v
INTEGRATION TEST
       |
       v
VERIFICATION

Không được chuyển logic nghiệp vụ chỉ dựa trên tên hàm hoặc tên form.

Phải xác định hành vi thực tế của hệ thống cũ.

87. Case Study 4 – Tối ưu LLM Codebase

Mục tiêu:

- Đánh giá kiến trúc model.
- Tối ưu inference.
- Tối ưu memory.
- Tối ưu training pipeline.
- Kiểm tra correctness.

Phân công:

Agent	Nhiệm vụ

Architecture Scout	Khảo sát kiến trúc
Kernel Worker	Tối ưu kernel
Memory Worker	Phân tích memory
Training Worker	Tối ưu training
Benchmark Worker	Benchmark
Reviewer	Review thuật toán
Verifier	Kiểm tra kết quả


Tất cả thay đổi phải được đánh giá trên cùng một benchmark và điều kiện chạy.

88. Case Study 5 – Nghiên cứu kỹ thuật

Mục tiêu: Nghiên cứu một kiến trúc phần mềm hoặc thuật toán mới.

Phân công:

- Literature Scout.
- Technical Researcher.
- Implementation Researcher.
- Counterexample Reviewer.
- Evidence Auditor.
- Coordinator.

Nguyên tắc:

- Tách thông tin từ nguồn và suy luận của Agent.
- Ghi lại nguồn.
- Không tự tạo citation.
- Phân biệt giả thuyết và kết quả thực nghiệm.
- Kiểm tra độc lập các kết luận quan trọng.

89. Case Study 6 – Sửa lỗi xuyên hệ thống

Mục tiêu: Một lỗi xuất hiện trong nhiều module.

Phân công:

ROOT CAUSE INVESTIGATOR
          |
          v
DEPENDENCY MAPPING
          |
     +----+----+
     |    |    |
     v    v    v
   API   DB  FRONTEND
   FIX   FIX    FIX
     |    |    |
     +----+----+
          |
          v
     REGRESSION
          |
          v
       VERIFIER

Không cho các Worker sửa từng triệu chứng độc lập trước khi Coordinator hiểu nguyên nhân gốc.


---

PHẦN XVI. BỘ PROMPT THỰC CHIẾN

90. Universal Swarm Prompt

Đây là prompt tổng quát để Coordinator tiếp nhận một nhiệm vụ lớn.

# PI CODING AGENT SWARM

You are operating as the Coordinator of a
multi-agent software engineering swarm.

## OBJECTIVE

{{OBJECTIVE}}

## PROJECT CONTEXT

{{PROJECT_CONTEXT}}

## REQUIREMENTS

{{REQUIREMENTS}}

## CONSTRAINTS

{{CONSTRAINTS}}

## PHASE 1: DISCOVERY

Inspect the repository.

Identify:

- Architecture.
- Languages.
- Frameworks.
- Modules.
- Dependencies.
- Entry points.
- Tests.
- Relevant files.
- Risks.

Do not modify files during discovery.

## PHASE 2: PLANNING

Create an execution plan.

Identify:

- Independent tasks.
- Sequential dependencies.
- Required agents.
- File ownership.
- Acceptance criteria.
- Verification commands.

Avoid unnecessary parallelism.

## PHASE 3: DELEGATION

Use Pi subagents.

Each implementation worker must receive:

- TASK ID.
- OBJECTIVE.
- OWNS.
- MUST NOT TOUCH.
- DEPENDENCIES.
- ACCEPTANCE CRITERIA.
- TEST COMMANDS.
- REPORT FORMAT.

Use separate workspaces when appropriate.

## PHASE 4: EXECUTION

Track every task.

Handle blockers.

Collect evidence.

Do not silently ignore failures.

## PHASE 5: REVIEW

Run independent read-only reviews.

Reject unsupported findings and incomplete implementation.

## PHASE 6: VERIFICATION

Run the actual required commands.

Record exit codes and output.

Never fabricate results.

## PHASE 7: INTEGRATION

Integrate only approved changes.

Run the full required regression suite.

## PHASE 8: COMPLETION

Produce a final report containing:

- Summary.
- Completed tasks.
- Modified files.
- Build results.
- Test results.
- Review results.
- Verification status.
- Remaining issues.

The system must use the configured free
OpenAI-compatible model.

Do not require paid API services.

A task is complete only when its acceptance
criteria have been verified.

91. Prompt – Read-only Audit

/swarm

Perform a complete read-only audit of this repository.

Create independent agents for:

- Architecture.
- Source code.
- Tests.
- Dependencies.
- Documentation.
- Build configuration.

All agents must operate in read-only mode.

Each finding must include:

- Finding ID.
- Severity.
- File path.
- Line number when applicable.
- Actual evidence.
- Technical explanation.
- Recommended action.

Do not invent issues.

Do not modify files.

The reviewer must challenge unsupported findings.

Return a prioritized report.

92. Prompt – Parallel Development

/swarm

Implement the requested feature.

First inspect the repository.

Identify independent implementation areas.

Create one worker for each independent area.

Requirements:

- Explicit file ownership.
- No overlapping writes.
- Preserve public APIs.
- Follow existing conventions.
- Add appropriate tests.
- Report actual changed files.
- Report actual command results.

Use parallel execution only where safe.

After implementation:

- Review all changes.
- Integrate all approved work.
- Run full tests.
- Run final verification.

Do not report completion without evidence.

93. Prompt – Multi-package Repair

/swarm

Run the existing test suite.

Group failures by package.

Create independent workers for packages
that can be repaired without overlapping changes.

Each worker must:

1. Identify root cause.
2. Inspect relevant code.
3. Fix the underlying issue.
4. Preserve assertions.
5. Add regression tests.
6. Run package tests.
7. Report evidence.

After workers finish:

- Review all diffs.
- Run the complete test suite.
- Run type checking.
- Run build.
- Confirm that no tests were weakened.

Do not mark completion if any mandatory check fails.

94. Prompt – Architecture Review

/swarm

Perform a comprehensive architecture review.

Create independent reviewers for:

- Architecture.
- Simplicity.
- Performance.
- Maintainability.
- Reliability.
- API design.

Read-only.

Do not modify the repository.

Evaluate:

1. Separation of concerns.
2. Dependency direction.
3. Module boundaries.
4. Abstraction complexity.
5. Duplicate logic.
6. Data flow.
7. Extensibility.
8. Testability.
9. Runtime performance.
10. Operational complexity.

Identify unnecessary complexity.

Do not recommend adding abstractions
without a concrete technical reason.

Produce a prioritized architecture report.

95. Prompt – Best of N

/swarm

Explore three independent implementations
for the requested optimization.

Each worker must:

- Work in an isolated workspace.
- Preserve public behavior.
- Use the same baseline.
- Avoid modifying benchmark definitions.
- Document the approach.
- Run the same correctness tests.

The verifier must independently:

- Inspect all changes.
- Run all required tests.
- Run the benchmark.
- Compare measured results.

Select the best implementation that passes
all correctness requirements.

Do not select a faster implementation
if it introduces unacceptable regressions.

96. Prompt – Security Review

/swarm

Perform a read-only security audit.

Create separate reviewers for:

- Authentication.
- Authorization.
- Input validation.
- Data handling.
- Dependency risks.
- Configuration.

Each finding must include:

- Exact location.
- Evidence.
- Impact.
- Severity.
- Reproducibility.
- Recommended remediation.

Do not modify source files.

Do not claim vulnerabilities without evidence.

A separate reviewer must validate important findings.

97. Prompt – Package Migration

/swarm

Migrate the selected packages to the new architecture.

First:

- Inspect current architecture.
- Map dependencies.
- Identify shared contracts.
- Define migration boundaries.

Then:

- Assign one owner per package.
- Use isolated workspaces.
- Preserve public behavior.
- Avoid overlapping changes.
- Create regression tests.
- Integrate package by package.

The verifier must check:

- Build.
- Tests.
- API compatibility.
- Dependency integrity.
- Migration completeness.

Do not mark the migration complete
while any required package remains unverified.

98. Prompt – Debugging khó

Use independent investigation agents
to diagnose the following issue:

{{BUG_DESCRIPTION}}

Create separate read-only investigations
for plausible root-cause areas.

Do not immediately change code.

Each investigator must report:

- Hypothesis.
- Evidence.
- Relevant files.
- Reproduction steps.
- Confidence.
- Alternative explanations.

The coordinator must compare findings.

Once a root cause is sufficiently supported,
create one implementation task.

After the fix:

- Run regression tests.
- Run independent review.
- Verify the original failure is resolved.

99. Prompt – Final Verification

Use an independent verifier to inspect
the complete implementation.

Do not trust previous completion reports.

Inspect:

- Git status.
- Git diff.
- Changed files.
- Acceptance criteria.
- Existing tests.
- New tests.
- Build output.
- Runtime behavior.

Execute all required verification commands.

Report actual exit codes.

Classify each criterion:

PASS
FAIL
UNVERIFIED
NOT_APPLICABLE

Do not modify source files.

Return the final verification report.


---

PHẦN XVII. QUẢN LÝ BẢO MẬT VÀ QUYỀN HẠN

100. Nguyên tắc bảo mật

Pi extensions và packages có thể thực thi mã trong môi trường máy tính của người dùng.

Vì vậy:

- Không cài package không rõ nguồn gốc một cách mù quáng.
- Không ghi API key vào Git.
- Không gửi .env cho Worker nếu không cần thiết.
- Không cho phép Agent đọc mọi thư mục không liên quan.
- Không cho phép Worker tự ý xóa dữ liệu.
- Không tự động thực hiện những thao tác phá hủy.
- Không cho phép Agent tự nâng quyền.

Tài liệu Pi cũng cảnh báo rằng extension và package có thể thực thi mã với quyền hệ thống.

101. Phân quyền theo vai trò

Agent	Đọc	Sửa code	Chạy test	Tích hợp

Coordinator	Có	Có điều kiện	Có	Có
Scout	Có	Không	Không cần	Không
Worker	Có	Trong phạm vi	Có	Không
Reviewer	Có	Không	Có điều kiện	Không
Verifier	Có	Không	Có	Không
Monitor	Task state	Không	Không	Không


Quyền đặc biệt

Coordinator không được tự động bỏ qua các điều kiện kiểm chứng chỉ vì Worker báo cáo thành công.

Các thao tác cần sự phê duyệt rõ ràng:

- Xóa dữ liệu quan trọng.
- Thay đổi database production.
- Thay đổi cấu hình triển khai.
- Thay đổi secret.
- Thực hiện migration có nguy cơ mất dữ liệu.
- Ghi đè các thay đổi của người dùng.

102. Secret Management

Không đưa API key vào:

.pi/settings.json

hoặc:

.pi-swarm/state/project.json

Nên dùng biến môi trường hoặc cơ chế credential của Pi.

Ví dụ:

export FREE_PROVIDER_API_KEY="your-key"

Sau đó sử dụng biến môi trường trong models.json:

{
  "apiKey": "FREE_PROVIDER_API_KEY"
}

Không commit credential.

103. Git Safety

Trước khi bắt đầu:

git status --short

Nếu có thay đổi chưa commit:

- Không tự ý xóa.
- Không tự ý reset.
- Không tự ý checkout đè.
- Phải phân biệt thay đổi của người dùng với thay đổi của Agent.

Trước khi tích hợp:

git diff --check
git diff --stat
git status --short

Không được mặc định rằng repository luôn sạch.


---

PHẦN XVIII. TỐI ƯU HIỆU QUẢ HỆ THỐNG

104. Không phải càng nhiều Agent càng tốt

Giả sử một nhiệm vụ có 10 bước tuần tự.

Chạy 10 Agent không khiến nhiệm vụ hoàn thành nhanh hơn nếu các bước phụ thuộc lẫn nhau.

Ngược lại, một nhiệm vụ có 5 package độc lập có thể hưởng lợi từ việc chạy nhiều Worker.

Điều cần tối ưu là mức độ độc lập, không phải số lượng Agent.

105. Adaptive Concurrency

Đề xuất:

INITIAL CONCURRENCY = 2

Observe:
- HTTP 429
- Request latency
- Timeout
- Queue depth
- Token usage

If stable:
    Increase cautiously.

If rate limited:
    Reduce concurrency.

If quota exhausted:
    Pause new execution.

Không cần tự động tăng concurrency liên tục.

Với provider miễn phí, nên ưu tiên ổn định hơn số lượng request.

106. Adaptive Delegation

Coordinator chỉ tạo Subagent khi có lý do.

Ví dụ:

Task is small
    -> Single Agent

Task requires independent investigation
    -> Scout

Task has 2-3 independent implementation lanes
    -> Parallel Workers

Task has high regression risk
    -> Add Reviewer + Verifier

Task is long-running
    -> Persistent Workflow

107. Giảm Context

Các biện pháp:

1. Không gửi toàn bộ repository cho Worker.
2. Không gửi toàn bộ lịch sử hội thoại.
3. Dùng Task Brief ngắn và rõ.
4. Chỉ gửi các file liên quan.
5. Tách báo cáo thành các phần.
6. Lưu kết quả vào filesystem.
7. Đọc lại những phần cần thiết.
8. Sử dụng Pi session và compaction có kiểm soát.

108. Giảm số vòng trao đổi

Không cần Coordinator hỏi Worker sau từng thao tác nhỏ.

Một Worker nên nhận đủ thông tin để hoàn thành một đơn vị công việc độc lập.

Thay vì:

Read file.
Report.

Read another file.
Report.

Edit one function.
Report.

Run test.
Report.

Nên:

Inspect the assigned module.

Implement the requested change.

Run required tests.

Inspect your diff.

Return one structured report.

Nhưng phải báo blocker ngay khi phát sinh.

109. Tối ưu Output

Worker nên trả:

- File đã sửa.
- Thay đổi chính.
- Lệnh đã chạy.
- Kết quả thực tế.
- Blocker.
- Vấn đề còn tồn tại.

Không cần lặp lại toàn bộ source code trong báo cáo.

110. Tối ưu chi phí bằng 0

Trong trường hợp provider thực sự miễn phí và không có phí bổ sung:

\[
C_{\text{model}} = 0
\]

Khi đó:

\[
C_{\text{system}}
=
C_{\text{hardware}}
+
C_{\text{electricity}}
+
C_{\text{network}}
+
C_{\text{storage}}
\]

Tuy nhiên, nếu provider miễn phí thay đổi quota hoặc chuyển một số model sang chế độ trả phí, giả định này không còn đúng.

Không nên xây dựng kiến trúc phụ thuộc vào một chương trình Free Tier không ổn định.


---

PHẦN XIX. LỘ TRÌNH XÂY DỰNG

111. Phase 1 – Pi Foundation

Mục tiêu:

- Cài Pi.
- Kết nối OpenAI-compatible provider.
- Kiểm tra model.
- Kiểm tra tool calling.
- Kiểm tra session.
- Kiểm tra Git.

Điều kiện hoàn thành:

[ ] Pi starts successfully
[ ] Free provider configured
[ ] Model appears in /model
[ ] Normal chat works
[ ] Tool calling works
[ ] Multi-turn works
[ ] Git environment works

112. Phase 2 – Subagents

Mục tiêu:

- Cài pi-subagents.
- Khởi chạy Scout.
- Khởi chạy Worker.
- Khởi chạy Reviewer.
- Kiểm tra child session.
- Kiểm tra báo cáo trả về.

Cài đặt:

pi install npm:pi-subagents

Kiểm tra:

pi list

Khởi động Pi:

pi

Yêu cầu thử:

Use scout to inspect this repository.

Do not modify files.

Return a structured report.

Sau đó:

Use reviewer to review the current implementation.

Do not modify files.

Identify correctness and maintainability issues.

113. Phase 3 – Basic Swarm

Mục tiêu:

- Coordinator.
- Scout.
- Hai Worker.
- Reviewer.
- Verifier.

Ban đầu chỉ sử dụng Task Board dạng file.

Chưa cần database hoặc một hệ thống quản lý phức tạp.

114. Phase 4 – Persistent Task Board

Xây dựng:

- Task Store.
- Message Store.
- Agent State.
- Event Log.
- Checkpoint.
- Recovery.

Điều kiện hoàn thành:

Có thể đóng Pi, khởi động lại và tiếp tục một task đã lưu mà không mất trạng thái quan trọng.

115. Phase 5 – Git Worktree

Xây dựng:

- Worktree Manager.
- Branch Management.
- Diff Inspector.
- Integration.
- Conflict Detection.

Kiểm tra bằng các task giả lập có thay đổi file riêng biệt.

116. Phase 6 – Verification Engine

Xây dựng:

- Acceptance Gate.
- Test Runner.
- Evidence Validator.
- Review Manager.
- Final Report.

Không cho phép task chuyển sang COMPLETED nếu chưa vượt qua các cổng bắt buộc.

117. Phase 7 – Free Provider Optimization

Xây dựng:

- Concurrency Manager.
- Rate Limit Handling.
- Retry Policy.
- Context Management.
- Quota State.
- Pause/Resume.

118. Phase 8 – Production Readiness

Kiểm tra:

- Session recovery.
- Git safety.
- Duplicate task prevention.
- Provider failure.
- Worker timeout.
- Partial failure.
- Logging.
- Test integrity.
- Extension security.
- Resource usage.

Chỉ sau đó mới sử dụng Swarm cho các dự án lớn.


---

PHẦN XX. CHECKLIST ĐÁNH GIÁ TOÀN BỘ HỆ THỐNG

119. Pre-launch Checklist

Pi Swarm Readiness (/)

% hoàn thành checklist [Đặt lại]

120. Kiểm thử nghiệm thu hệ thống

Không chỉ kiểm tra từng thành phần. Cần kiểm tra toàn bộ quy trình.

Test	Kết quả mong muốn

Provider unavailable	Swarm không mất trạng thái
HTTP 429	Request được điều tiết
Worker timeout	Task chuyển trạng thái phù hợp
Worker reports false success	Verifier phát hiện
Worker changes restricted file	Bị phát hiện
Reviewer rejects	Task quay lại Rework
Build fails	Không được PASS
Pi restarts	Có thể phục hồi
Duplicate task	Không thực thi trùng ngoài ý muốn
Git conflict	Không tự động ghi đè
Missing test command	UNVERIFIED
Quota exhausted	Pause, bảo toàn dữ liệu



---

PHỤ LỤC A. BẢNG THUẬT NGỮ

Thuật ngữ	Giải thích

Pi Coding Agent	Môi trường AI Coding Agent
Agent	Tác tử AI thực hiện nhiệm vụ
Swarm	Nhóm nhiều Agent phối hợp
Coordinator	Agent điều phối
Scout	Agent nghiên cứu codebase
Worker	Agent thực thi
Reviewer	Agent đánh giá mã nguồn
Verifier	Agent xác nhận kết quả
Monitor	Agent giám sát
Subagent	Phiên Agent con
Parent Session	Phiên Agent cha
Child Session	Phiên Agent con
Provider	Dịch vụ cung cấp model
OpenAI-compatible	Giao thức API tương thích OpenAI
Chat Completions	API hội thoại
Tool Calling	Khả năng gọi công cụ
Context Window	Giới hạn ngữ cảnh
Task Board	Bảng quản lý nhiệm vụ
Task Ownership	Quyền sở hữu nhiệm vụ
Lane	Phần công việc độc lập
Dependency	Quan hệ phụ thuộc
Worktree	Git working tree độc lập
Checkpoint	Điểm lưu trạng thái
Recovery	Khôi phục
Verification	Kiểm chứng
Acceptance Gate	Cổng chấp nhận
Evidence	Bằng chứng
Rate Limit	Giới hạn tốc độ request
RPM	Requests per minute
TPM	Tokens per minute
Concurrency	Số tác vụ đồng thời
Retry	Thử lại
Backoff	Chờ trước khi thử lại
Idempotency	Tính an toàn khi thực hiện lại
Pipeline	Quy trình tuần tự
Best of N	Nhiều phương án độc lập
Council of Agents	Nhóm Agent đánh giá
Extension	Thành phần mở rộng Pi
Skill	Quy trình chuyên môn
Prompt Template	Prompt có thể tái sử dụng
Runtime	Môi trường thực thi


PHỤ LỤC B. CẤU HÌNH MẪU TOÀN HỆ THỐNG

Đây là cấu hình mục tiêu để thống nhất các thành phần.

B.1. Swarm Configuration

.pi/swarm/config.json

{
  "version": "1.0",
  "name": "Pi Coding Agent Swarm",
  "provider": {
    "id": "free-openai-compatible",
    "api": "openai-completions",
    "model": "YOUR_FREE_MODEL_ID",
    "paidProvidersAllowed": false
  },
  "agents": {
    "coordinator": {
      "enabled": true,
      "role": "coordinator",
      "tools": [
        "read",
        "write",
        "edit",
        "bash"
      ]
    },
    "scout": {
      "enabled": true,
      "role": "research",
      "readOnly": true
    },
    "worker": {
      "enabled": true,
      "role": "implementation"
    },
    "reviewer": {
      "enabled": true,
      "role": "code-review",
      "readOnly": true
    },
    "verifier": {
      "enabled": true,
      "role": "verification",
      "readOnly": true
    },
    "monitor": {
      "enabled": true,
      "role": "monitor"
    }
  },
  "execution": {
    "maxConcurrentAgents": 3,
    "maxConcurrentRequests": 2,
    "maxRetries": 2,
    "requireTaskOwnership": true,
    "requireEvidence": true,
    "requireReview": true,
    "requireVerification": true,
    "isolatedWorkspaces": true
  },
  "safety": {
    "preserveUserChanges": true,
    "protectEnvironmentFiles": true,
    "protectGitHistory": true,
    "preventTestWeakening": true,
    "requireApprovalForDestructiveActions": true
  },
  "recovery": {
    "enabled": true,
    "checkpointAfterTask": true,
    "resumeInterruptedTasks": true,
    "preserveWorkerReports": true
  }
}

Đây là schema thiết kế của Swarm Runtime, không phải schema cấu hình native của Pi hoặc pi-subagents. Phải viết bộ parser và validator tương ứng trước khi sử dụng.

B.2. Agent Registry

.pi/swarm/agents.json

{
  "agents": [
    {
      "id": "coordinator",
      "role": "coordinator",
      "prompt": "agents/coordinator.md",
      "mode": "orchestrator"
    },
    {
      "id": "scout",
      "role": "research",
      "prompt": "agents/scout.md",
      "mode": "read-only"
    },
    {
      "id": "worker",
      "role": "implementation",
      "prompt": "agents/worker.md",
      "mode": "write"
    },
    {
      "id": "reviewer",
      "role": "reviewer",
      "prompt": "agents/reviewer.md",
      "mode": "read-only"
    },
    {
      "id": "verifier",
      "role": "verifier",
      "prompt": "agents/verifier.md",
      "mode": "read-only"
    },
    {
      "id": "monitor",
      "role": "monitor",
      "prompt": "agents/monitor.md",
      "mode": "monitor"
    }
  ]
}

B.3. Task Schema

.pi/swarm/schemas/task.schema.json

{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Pi Swarm Task",
  "type": "object",
  "required": [
    "task_id",
    "title",
    "owner",
    "status",
    "acceptance_criteria"
  ],
  "properties": {
    "task_id": {
      "type": "string"
    },
    "title": {
      "type": "string"
    },
    "description": {
      "type": "string"
    },
    "owner": {
      "type": "string"
    },
    "status": {
      "enum": [
        "pending",
        "ready",
        "assigned",
        "active",
        "blocked",
        "reported",
        "reviewing",
        "rework",
        "verifying",
        "rejected",
        "verified",
        "integrated",
        "completed"
      ]
    },
    "owns": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "must_not_touch": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "dependencies": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "acceptance_criteria": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "verification_commands": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "attempt": {
      "type": "integer",
      "minimum": 0
    }
  },
  "additionalProperties": true
}

B.4. Final Architecture

PI SWARM ARCHITECTURE

Mô hình vận hành mục tiêu

USER / DEVELOPER

Yêu cầu và phê duyệt

PI CODING AGENT — PARENT SESSION

Coordinator · Planning · Integration

Scout

Discovery

Workers

Implementation

Reviewers

Code review

Verifier

Acceptance gate

SWARM RUNTIME

Task Board · Scheduler · Message Log · Recovery

GIT / FILESYSTEM / TEST ENVIRONMENT

Worktrees · Builds · Tests · Evidence

ONE FREE OPENAI-COMPATIBLE MODEL

Shared by all Agent roles


---

PHỤ LỤC C. DANH MỤC TÀI LIỆU KỸ THUẬT

Các tài liệu nên được sử dụng để kiểm tra implementation thực tế:

1. Pi Coding Agent

- Pi Documentation (https://docs.pi.dev/)
- Pi Monorepo (https://github.com/badlogic/pi-mono)
- Extensions (https://docs.pi.dev/latest/extensions)
- Models (https://docs.pi.dev/latest/models)
- Settings (https://docs.pi.dev/latest/settings)

2. Pi Subagents

- pi-subagents package (https://pi.dev/packages/pi-subagents)
- pi-subagents repository (https://github.com/nicopreme/pi-subagents)

3. OpenAI-compatible configuration

- Custom Models (https://docs.pi.dev/latest/models)
- Custom Providers (https://docs.pi.dev/latest/custom-provider)

4. Git

- Git Worktree Documentation (https://git-scm.com/docs/git-worktree)
- Git Merge Documentation (https://git-scm.com/docs/git-merge)


---

TỔNG KẾT: PI CODING AGENT SWARM

Kiến trúc cuối cùng không còn phụ thuộc vào Gemini Neon, Hydrogen hay Carbon.

Chúng ta sử dụng một model miễn phí tương thích OpenAI và tổ chức các Agent theo chuyên môn.

Thành phần	Vai trò

Pi Coding Agent	Agent Runtime
OpenAI-compatible provider	Model endpoint
Free model	Bộ máy suy luận
Coordinator	Lập kế hoạch và điều phối
Scout	Nghiên cứu codebase
Workers	Lập trình và thực thi
Reviewers	Phản biện và kiểm tra
Verifier	Kiểm chứng
Monitor	Theo dõi
Pi Subagents	Thực thi các phiên Agent con
Task Board	Quản lý công việc
Git Worktree	Cô lập workspace
Swarm Extension	Điều phối và quản lý
Verification Engine	Cổng kiểm tra
Recovery Engine	Phục hồi
Scheduler	Điều tiết tài nguyên


10 nguyên tắc cốt lõi

1. Một model miễn phí, nhiều vai trò Agent.
2. Coordinator quản lý, Worker thực thi.
3. Scout phải nghiên cứu trước khi lập trình.
4. Mỗi Worker phải có quyền sở hữu riêng.
5. Chỉ chạy song song khi công việc độc lập.
6. Dùng Git Worktree để cô lập thay đổi khi cần.
7. Reviewer phải kiểm tra độc lập.
8. Verifier phải dựa trên bằng chứng thực tế.
9. Task Board phải lưu trạng thái bền vững.
10. Không đánh đổi tính đúng đắn để lấy tốc độ hoặc số lượng Agent.

Quyết định kiến trúc cuối cùng

Tôi đề xuất chọn cấu hình sau làm nền tảng:

Pi Coding Agent (Core)

pi-subagents (Delegation)

OpenAI-compatible Free Model (Model)

TypeScript Swarm Extension (Custom)

Filesystem Task Board (Persistence)

Git Worktree (Isolation)

Independent Reviewer + Verifier (Quality)

Một điểm quan trọng cần giữ nguyên trong thiết kế: Không nên viết lại Pi Subagents từ đầu. Hãy tận dụng cơ chế Subagent, session và workflow đã có; chỉ xây dựng thêm những thành phần Pi chưa cung cấp theo đúng yêu cầu của hệ thống, đặc biệt là Task Board bền vững, ownership enforcement, verification gate, quota scheduling và recovery.

Đây là hướng có ít thành phần trùng lặp hơn, giảm chi phí bảo trì và phù hợp với mục tiêu sử dụng một model miễn phí.

Giới hạn xác minh: Tôi đã đối chiếu cấu hình model, extension và package Subagents với tài liệu Pi hiện có. Tôi chưa thể xác minh endpoint miễn phí cụ thể vì bạn chưa chỉ định nhà cung cấp. Các model ID, quota, khả năng tool calling và cấu hình giới hạn thực tế phải được kiểm tra với provider được chọn. Những file JSON trong tài liệu là cấu hình mẫu hoặc schema thiết kế, không phải một bộ cài Swarm đã được chạy kiểm thử tích hợp.


---

Kết luận: Xây dựng Pi thành một môi trường AI Software Engineering đa tác tử, trong đó một model miễn phí có thể đảm nhiệm toàn bộ vai trò thông qua các session độc lập, có phân quyền, điều phối, kiểm chứng và quản lý trạng thái.
