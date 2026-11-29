# 금융도우미 Frontend

> **검토된 공식 금융 근거를 안내하고, 저장한 정보의 변경 이력을 비교하는 웹 서비스**

금융도우미는 자연어 금융 질문을 공식문서에서 추출한 **Reviewer 승인 근거(Claim)**와 연결하는 금융정보 안내 프로젝트입니다. 질문이 모호하면 선택형 질문으로 범위를 확인하고, 공식 출처와 적용 조건, 예외를 함께 표시합니다. 로그인 사용자는 안내받은 근거를 저장하고, 이후 해당 근거가 변경되면 **저장 당시 내용과 최신 승인 내용의 차이**를 확인할 수 있습니다

이 저장소는 **Next.js 기반 사용자 화면과 Reviewer 검토 화면**을 담당합니다. Backend의 승인과 공개 자격 판정 결과를 표시하며, 사용자가 볼 수 없는 근거를 임의로 생성하거나 확정하지 않습니다

**[Backend 저장소](https://github.com/Economy0326/financial-helper-backend) | [프로젝트 문서(Notion)](https://app.notion.com/p/3bd25931ce3580ae8ad8f0fa3acdf41a)**

> **프로젝트 상태:** 포트폴리오용 MVP입니다. 현재 검색의 질문 관련성에는 확인된 한계가 있으며, 일반 사용자 대상 자동 금융정보 안내 서비스로 운영할 준비가 완료된 것은 아닙니다

## 1. 핵심 기능

| 사용자 경험 | 구현 내용 |
| --- | --- |
| 자연어 질문 | 금융상품과 제도에 관해 자유롭게 질문 |
| 질문 구체화 | 대상과 목적이 모호하면 선택지로 범위 확인 |
| 공식 근거 안내 | Reviewer가 검토한 원문, 출처, 조건과 예외 표시 |
| FAQ | Reviewer가 공개한 질문과 공식 근거 조회 |
| 상담 기록 | 로그인 사용자의 기록 저장, 조회, 삭제 |
| **근거 변경 알림** | 변경된 근거가 새 READY에 반영되면 홈에 미확인 기록 수 표시 |
| **근거 변경 비교** | 저장 당시 Snapshot A와 현재 승인 READY C의 차이 비교 |
| Reviewer 화면 | 문서와 Claim 심사, READY 확인, 변경 안내 결정 |

### 질문과 공식 근거 확인

| 홈과 변경 알림 | 질문과 승인 근거 |
| :---: | :---: |
| <img src="./docs/images/01_home.png" width="450" alt="홈 화면과 금융정보 변경 알림" /> | <img src="./docs/images/02_question.png" width="450" alt="자연어 질문과 승인된 공식 근거" /> |

| 질문 구체화 | 조건과 예외 확인 |
| :---: | :---: |
| <img src="./docs/images/03_clarification.png" width="450" alt="선택형 추가질문" /> | <img src="./docs/images/04_evidence_detail.png" width="450" alt="공식 근거의 적용 조건과 예외" /> |

사용자가 질문이나 선택지를 변경하면 이전 선택에 종속된 상태를 초기화합니다. 또한 **늦게 도착한 이전 요청의 결과가 현재 화면을 덮어쓰지 않도록** 처리했습니다

### 핵심 기능: 저장한 근거의 변경 추적

공식문서가 변경되더라도 과거에 저장한 근거는 최신 내용으로 덮어쓰지 않습니다. Reviewer의 변경 결정과 새로운 승인, READY 상태가 확인된 경우에만 사용자에게 변경 내용을 안내합니다

| 기록 목록의 `근거 변경` 표시 | 저장 당시 A와 현재 C 비교 |
| :---: | :---: |
| <img src="./docs/images/06_reports_list.png" width="450" alt="변경된 기록의 근거 변경 표시" /> | <img src="./docs/images/07_reports_comparison.png" width="450" alt="저장 당시 판본 1과 현재 판본 3의 근거 비교" /> |

- **미확인 알림:** 홈에서 변경이 반영된 저장 기록 수 확인
- **Snapshot 보존:** 비교를 확인한 뒤에도 저장 당시 근거 유지
- **변경 이력:** 읽음 이후에도 기록 목록의 `근거 변경` 표시 유지
- **후속 변경:** A→B 확인 후 B→C가 READY에 반영되면 미확인 알림 재발생
- **권한 보호:** 연결이 불분명하거나 발췌 권한이 없는 과거 원문은 비공개

### Reviewer 화면

| 공식문서 관리 | Claim 변경 비교 |
| :---: | :---: |
| <img src="./docs/images/08_reviewer_documents.png" width="450" alt="Reviewer 공식문서 관리 화면" /> | <img src="./docs/images/09_reviewer_change.png" width="450" alt="Reviewer 변경 비교와 저장된 결정" /> |

Reviewer는 이전 Claim과 새 Claim의 문장, 조건, 예외를 비교하고 **안내 필요 / 안내 불필요 / 판단 보류**를 결정합니다

변경 결정만으로 사용자에게 즉시 공개되지는 않으며, Backend가 새 승인과 READY, 발췌 권한을 다시 확인합니다

<details>
<summary>FAQ와 Reviewer Claim 검토 화면 더 보기</summary>

| 공개 FAQ | Claim 검토 |
| :---: | :---: |
| <img src="./docs/images/05_faq_list.png" width="450" alt="공개 FAQ 목록" /> | <img src="./docs/images/10_reviewer_claims.png" width="450" alt="Reviewer Claim 검토 화면" /> |

</details>

> 스크린샷은 격리 환경의 시연용 합성 데이터를 사용했습니다. 실제 Next.js와 Spring Boot를 연결한 Chrome에서 1440×900 해상도로 촬영했으며, 검색 모델과 외부 로그인 제공자는 로컬 테스트 대역을 사용했습니다

## 2. 사용자 요청 흐름

```mermaid
flowchart TD
    A["자연어 금융 질문"] --> B["Backend 검색 요청"]
    B --> C{"질문 구체화 필요?"}
    C -->|예| D["선택형 추가질문"]
    D --> B
    C -->|아니요| E{"공개 가능한 근거가 충분한가?"}
    E -->|예| F["공식 근거와 적용 조건 표시"]
    E -->|아니요| G["NO_MATCH 안내"]
    F --> H["사용자 기록 저장"]
    H --> I["공식 근거 변경"]
    I --> J["Reviewer 확인 및 READY 반영"]
    J --> K["변경 알림과 기록 목록 표시"]
    K --> L["저장 당시 A와 현재 C 비교"]
```

근거 검색과 변경 안내의 **공개 여부는 Backend가 판정**합니다. Frontend는 판정 결과에 따라 사용자 화면과 기록 상태를 표시합니다

## 3. Frontend 설계

| 기술 | 사용 목적 |
| --- | --- |
| Next.js 16.3.2, React 19.2.8 | 사용자와 Reviewer 화면 |
| TypeScript | UI 상태와 API 응답 타입 관리 |
| Tailwind CSS 4 | 스타일링 |
| TanStack Query 5 | 서버 상태 조회와 캐싱 |
| Zustand 5 | 질문과 구체화 상태 관리 |
| Fetch API | Spring Boot REST API 연동 |

### 상태 관리 원칙

- **Backend:** 인증, 근거 공개 권한과 기록 소유권의 기준
- **TanStack Query:** 세션과 서버 데이터 조회 및 캐싱
- **Zustand:** 질문 입력과 다단계 선택 상태 관리
- **React 로컬 상태:** 화면 단위 입력과 표시 상태

질문 구체화 과정에서 선택지를 변경하면 종속 상태를 초기화하고, 과거 요청의 응답이 현재 결과에 영향을 주지 않도록 처리했습니다

사용자의 질문과 상담 내용은 브라우저 `localStorage`에 영구 저장하지 않습니다. 기록 소유권과 근거 공개 권한은 Backend에서도 검증합니다

## 4. 테스트 및 검증

| 검증 항목 | 결과 |
| --- | --- |
| Frontend 테스트 | **15/15 통과** |
| TypeScript 검사 | 통과 |
| ESLint | 통과 |
| 프로덕션 빌드 | 통과 |
| 실제 브라우저 E2E | **2종 시나리오, 총 3/3 성공** |
| 주요 사용자 흐름 | 질문, 추가질문, FAQ, 로그인, 기록 관리, 변경 안내 |
| 보안 검증 | 기록 소유권, CSRF, 발췌 권한 차단 확인 |

실제 Next.js, Spring Boot, Chrome을 연결해 사용자와 Reviewer 흐름을 검증했습니다

Chrome E2E에는 격리 PostgreSQL과 합성 Claim, 로컬 KURE 및 OAuth 대역을 사용했습니다. 실제 KURE-v2와 승인 Claim 41건의 검색 정합성은 별도의 Backend 통합 검증에서 확인했습니다

외부 카카오, 네이버 실계정 로그인과 배포 HTTPS 구간은 검증하지 않았습니다

### 테스트 명령

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
```

### 알려진 한계

실제 검색에서 질문과 무관한 공식 근거가 반환되는 사례(FH06, FH07)와 관련 후보가 최종 결과에서 누락되는 문제가 확인됐습니다

공식 출처와 승인 상태가 유효하더라도 질문에 적합한 근거임을 보장하는 것은 아닙니다

상세 검증 결과와 개선 방향은 [테스트 및 정량평가](https://app.notion.com/p/42325931ce3581f3a3dfd3a8a48990dd)와 [실서비스 개선 로드맵](https://app.notion.com/p/42725931ce35811a9aadffbb2dac56d9)에 정리했습니다

## 5. 로컬 실행

### 설치

Node.js와 npm이 필요하며, Backend가 별도로 실행 중이어야 합니다

```bash
npm ci
```

`.env.example`을 참고해 `.env.local`을 작성합니다

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080/api/v1
```

### 개발 서버

```bash
npm run dev
```

기본 접속 주소는 `http://localhost:3000`입니다

### 프로덕션 실행

```bash
npm run build
npm run start
```

Backend 연동 시 실제 접속 주소에 맞게 CORS와 OAuth 설정을 조정해야 합니다

API 키, DB 비밀번호, OAuth Client Secret 등의 비밀정보는 `NEXT_PUBLIC_*` 환경변수에 저장하지 않습니다

스크린샷에 사용한 합성 데이터 환경은 기본 실행만으로 자동 생성되지 않습니다

## 관련 링크

- [Backend Repository](https://github.com/Economy0326/financial-helper-backend)
- [금융도우미 프로젝트 문서 (Notion)](https://app.notion.com/p/3bd25931ce3580ae8ad8f0fa3acdf41a)