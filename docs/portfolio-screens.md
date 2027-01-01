# 금융도우미 최종 화면

아래 Markdown을 Frontend 저장소 루트의 README에 복사하면 화면이 한 장씩 표시됩니다. 모든 PNG는 1680 × 1260입니다. 대표 흐름에는 여섯 장을 골랐고, 나머지는 기능 설명에 맞춰 교체할 수 있습니다.

```markdown
### 금융정보 찾기와 상담 이어하기

공식문서 검색과 AI 상담을 한 화면에서 시작합니다. 진행 중인 상담이 있으면 홈에서 이어갈 수 있습니다.

![금융도우미 홈의 공식문서 검색, AI 상담, 이전 상담 이어하기](docs/images/final-20/01-home.png)

### 검색 결과에서 원문 확인

“퇴직연금이면 전부 예금보호 대상인가요?”를 검색하고 관련 원문 발췌를 펼친 화면입니다. 제목으로 공식기관 원문을 열 수 있습니다.

![공개 검색에서 관련 문서와 근거가 된 문단을 펼친 화면](docs/images/final-20/03-search-evidence.png)

### 상황에 맞는 추가질문

최종 평가의 가상 사례에서 나온 추가질문과 실제 선택입니다. 현재 확인된 내용으로 설명을 받거나 선택한 조건으로 상담을 이어갈 수 있습니다.

![새출발기금 변제계획 이행 기간 질문에서 실제 평가 선택지를 선택한 화면](docs/images/final-20/05-follow-up-choice.png)

### 후속 안내문과 직접 인용

같은 평가 사례의 후속 안내문입니다. 설명 아래에서 인용 구간과 판본을 확인할 수 있습니다.

![후속 안내문 안에서 공식 근거와 인용문을 펼친 화면](docs/images/final-20/06-verified-guide.png)

### 저장한 안내문 다시 보기

상담 기록에서 저장한 안내문과 출처를 다시 열고 인쇄할 수 있습니다.

![저장한 금융 안내문의 출처와 인쇄 버튼](docs/images/final-20/08-saved-print.png)

### 관리자 공식문서 관리

관리자는 URL을 입력해 검토를 시작하고 원문과 이용 조건을 확인한 뒤 등록합니다. 아래는 등록 전 화면입니다.

![공식문서 URL 입력, 확인 체크박스, 등록 버튼이 있는 관리자 화면](docs/images/final-20/10-admin-registration.png)
```

### 기능별 추가 이미지

| 화면 | 이미지 |
|---|---|
| 공식문서 목록·제목 검색·목록 복사 | [02-official-documents.png](images/final-20/02-official-documents.png) |
| 최초 상담 질문 입력 | [04-consultation.png](images/final-20/04-consultation.png) |
| 최초 검증 안내문과 직접 인용 | [12-initial-guide.png](images/final-20/12-initial-guide.png) |
| 저장 안내문 목록 | [07-saved-list.png](images/final-20/07-saved-list.png) |
| 최초 실패 시 무료 공식문서 검색 이동 | [09-recovery.png](images/final-20/09-recovery.png) |
| 관리자 목록·갱신·이용권 검토·비활성화 | [11-admin-inventory.png](images/final-20/11-admin-inventory.png) |

### 캡처 조건

격리 Docker의 제품 Frontend를 Chrome으로 캡처했습니다. 02·03은 격리 Backend의 실제 공개 목록과 일반 검색 결과입니다. 12는 기존 A01 평가의 최초 검증본, 05·06은 A14의 실제 추가질문·선택과 후속 검증본을 재생한 화면입니다. 07·08은 같은 A14 자료를 저장본 UI에 표시했습니다. 로그인 상태, 잔여 횟수, 이어하기, 저장 목록 메타데이터, 오류 상태, 관리자 권한·관리 상태는 화면 재현용입니다. 관리자 카드의 제목·URL은 실제 공개 목록을 사용했습니다. 이번 캡처에서 상담 제출·저장·인쇄·관리자 등록 및 갱신을 새로 실행하지 않았습니다.
