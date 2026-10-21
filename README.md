# PPT Automate (PPT 자동 생성 파이프라인)

AI 에이전트가 선언적 JSON 설계도를 기반으로, 일관된 브랜드 테마와 레이아웃이 적용된 PowerPoint 프레젠테이션(.pptx)을 자동으로 빌드하고 배포할 수 있도록 돕는 파이프라인 엔진입니다.

---

## 💡 기획 의도 및 설계 철학

### 1. "설계(JSON)와 빌드(Python)의 분리"
기존의 프레젠테이션 생성 라이브러리는 코드가 디자인 세부 사항과 얽혀 있어 비개발자나 AI 에이전트가 레이아웃을 동적으로 변경하기 매우 까다로웠습니다. 
본 프로젝트는 **"AI는 프레젠테이션의 '구조와 내용'만 JSON으로 설계하고, 복잡한 PPTX 컴파일 및 브랜드 스타일 입히기는 파이썬 엔진이 전담한다"**는 철학을 바탕으로 개발되었습니다.

### 2. 브랜드 가이드라인의 자동 준수 (AI-Friendly)
AI가 작성한 원천 데이터가 시각적으로 조화롭고 신뢰감을 줄 수 있도록, 디자인 시스템의 핵심 요소(Pretendard 폰트, 정제된 HSL 브랜드 컬러 팰릿, 슬라이드 아키타입별 배경 대비 가독성 규칙)를 파이프라인 내부 로직으로 구현해 디자인 품질의 편차를 없앴습니다.

---

## 📅 개발 로드맵 및 단계별 도달 과정 (Phases)

프로젝트는 총 6가지 핵심 페이즈와 구조적 리팩토링 단계를 거쳐 완성되었습니다.

```mermaid
graph TD
    P1["Phase 1: 핵심 빌더 구축"] --> P2["Phase 2: JSON 스키마 설계"]
    P2 --> P3["Phase 3: 템플릿 연동"]
    P3 --> P4["Phase 4: 테마 디자인 자동화"]
    P4 --> P5["Phase 5: 차트 브랜딩 고도화"]
    P5 --> P6["Phase 6: 시뮬레이션 및 검증"]
    P6 --> P7["Phase 7: Web Studio 구축 및 AI API 연동"]
    P7 --> P8["Phase 8: 18종 레이아웃 고도화 및 AI 스마트 에디터"]
    P8 --> PR["Refactoring: 모듈화 폴더 구성"]
```

### [Phase 1] 파이프라인 핵심 빌더 구축
- **작업**: JSON 설계도를 읽어 `python-pptx`를 통해 슬라이드를 구성하고 텍스트 및 기본 형태를 빌드하는 최소 동작 기능 구현.
- **결과**: `build_ppt.py` 개발의 기초 수립.

### [Phase 2] JSON 구조 유효성 검증을 위한 스키마 설계
- **작업**: AI 에이전트가 유효하지 않은 임의의 데이터나 빠진 필수 필드를 주입하지 않도록 `jsonschema` 기반 검증 체계 확립.
- **결과**: [schemas/ppt_schema.json](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/schemas/ppt_schema.json) 생성 및 빌드 시 사전 검증 도입.

### [Phase 3] 템플릿 기반 렌더링 로직 연동
- **작업**: 아무런 디자인 요소가 없는 기본 레이아웃 대신, 사전에 지정된 레이아웃 배경색 및 크기를 반영하여 동작하도록 연동 구조를 완성.

### [Phase 4] 마스터 템플릿 연동 및 테마 디자인 자동화
- **작업**: 
  - 표지(Cover)와 종결(Closing) 슬라이드는 신뢰감을 주는 다크 Navy(#0F172A), 본문(TitleBody)은 깔끔한 White(#FFFFFF) 배경색을 마스터 슬라이드에 적용.
  - 마스터 템플릿 생성용 [src/create_base_template.py](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/src/create_base_template.py) 구축.
  - 템플릿 배경색과의 대비를 극대화하여 글자가 묻히지 않도록, 파이프라인 내부에서 폰트 색상을 White / Navy / Slate-600으로 자동 변환 처리. 폰트를 Pretendard로 일괄 적용.

### [Phase 5] 차트 브랜딩 및 시각 디자인 고도화
- **작업**:
  - 차트(Column, Bar 등)를 삽입할 때 브랜드 전용 HSL 팰릿(Blue, Light Blue, Navy, Orange, Green)이 순차 대입되도록 자동화.
  - 범례 및 축 레이블의 가독성을 높이기 위해 Pretendard 10Pt, Slate-600 색상 강제 지정 로직 탑재.

### [Phase 6] 실전 에이전트 시뮬레이션 검증 및 통합 완료
- **작업**: 가상의 AI 에이전트가 작성한 고난도 실전 설계도([examples/simulation_design.json](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/examples/simulation_design.json))를 사용해 빌드 안정성을 종합 테스트 및 예외 처리 강화.
- **해결된 이슈**: Windows 인코딩 이슈 해결, 차트 중복 생성 방지 로직 적용, 빈 본문 리스트 예외 처리 추가 등.

### [Phase 7] Interactive Web Studio 구축 및 AI API 연동
- **작업**: 
  - 사용자가 실시간으로 텍스트를 입력하고 13종 슬라이드 아키타입 미리보기를 볼 수 있는 React(Vite) 기반 프론트엔드(`frontend/`) 구축.
  - JSON 생성 및 PPT 다운로드, AI 문장 교정(Mock)을 지원하는 FastAPI 백엔드 서버(`src/api.py`) 구축.
- **결과**: 개발자/CLI 툴에서 일반 사용자도 웹 브라우저로 접근 가능한 Full-stack 어플리케이션으로 진화.

### [Phase 8] 18종 레이아웃 고도화 및 AI 스마트 에디터
- **작업**:
  - `Timeline`, `SWOT`, `KeyMetrics`, `Table`, `TeamProfile` 5종의 필수 비즈니스 아키타입 추가.
  - React 에디터에 '보고서/제안서/캐주얼' 등 AI 톤앤매너 설정 기능 탑재 및 레이아웃(Chart 등)별 스마트 가이드 추가.
  - FastAPI에서 Raw Text를 `milestones`, `swot` 등의 JSON 구조로 스마트 파싱하여 파이썬 렌더링 엔진으로 연동.
- **결과**: 기획서, 제안서를 작성하기에 손색없는 18종의 완벽한 템플릿 생태계 구축 및 프론트엔드-백엔드 데이터 통신 최적화.

### [Refactoring] 모듈러 폴더 구성 및 재배치 (현재 상황)
- **작업**: 루트에 흩어져 있던 스크립트와 데이터, 템플릿을 정돈하여 유지보수하기 쉬운 현재의 모듈화 구조로 완성하였습니다.

---

## 📂 상세 폴더 구성 및 파일 역할

```
PPT_Automate/
├── frontend/               # React + Vite 기반 Web Studio 프론트엔드 앱
├── src/                    # 실행용 파이썬 스크립트 소스 코드
│   ├── api.py              # FastAPI 백엔드 서버
│   ├── build_ppt.py
│   └── create_base_template.py
├── schemas/                # 검증용 JSON 스키마
│   └── ppt_schema.json
├── templates/              # 디자인 템플릿 및 레이아웃 카탈로그
│   ├── base.pptx
│   └── Catalog/
│       ├── archetype-catalog.html
│       └── chart-catalog.html
├── examples/               # 활용 사례 설계도 및 빌드 결과물
│   ├── sample_design.json
│   ├── simulation_design.json
│   └── (출력된 *.pptx 파일들)
├── AI_INSTRUCTIONS.md      # AI 에이전트용 특화 프롬프트 지시서
├── README.md               # 프로젝트 종합 가이드 (본 문서)
├── requirements.txt        # 패키지 의존성 목록
└── .gitignore              # 버전 관리 제외 규칙
```

### 1. `src/` (소스 코드 디렉토리)
- **[build_ppt.py](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/src/build_ppt.py)**:
  - **역할**: 파이프라인의 핵심 구동 엔진입니다. 입력 JSON 설계도를 파싱하고, [schemas/ppt_schema.json](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/schemas/ppt_schema.json)을 통한 구조 검증 후 [templates/base.pptx](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/templates/base.pptx) 위에 본문 텍스트, 제목, 차트를 정밀하게 배치합니다. 이 과정에서 폰트, 색상 대비 가독성 룰, 차트 스타일 등이 전처리됩니다.
- **[create_base_template.py](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/src/create_base_template.py)**:
  - **역할**: 마스터 슬라이드 정보가 정의된 `base.pptx` 파일을 생성하는 도구입니다. 0번 레이아웃(Cover)은 Navy, 1번 레이아웃(Body)은 White, 5번 레이아웃(Closing)은 Navy로 배경 단색 채우기를 정의하여 저장합니다.

### 2. `schemas/` (검증 디렉토리)
- **[ppt_schema.json](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/schemas/ppt_schema.json)**:
  - **역할**: 설계도의 '정밀 안전장치'입니다. 슬라이드 아키타입 정의(`Cover`, `TitleBody`, `Chart`, `Closing`), 차트 데이터 구조(`type`, `categories`, `series`), 본문 배열의 구성 요건 등을 엄격하게 선언해 둡니다.

### 3. `templates/` (디자인 자산 디렉토리)
- **[base.pptx](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/templates/base.pptx)**:
  - **역할**: 프레젠테이션의 레이아웃 뼈대 역할을 담당하는 기본 파워포인트 파일입니다. `build_ppt.py`는 기본적으로 이 파일을 베이스로 새 슬라이드를 추가해 나갑니다.
- **`Catalog/`**:
  - **역할**: 프레젠테이션 구성 요소의 템플릿 정의서입니다. `archetype-catalog.html`과 `chart-catalog.html`은 HTML 기반 카탈로그로서, AI 에이전트가 어떤 슬라이드 형태와 차트 타입을 쓸 수 있는지 미리 읽고 학습할 수 있도록 참고 자료 역할을 합니다.

### 4. `examples/` (사례 및 결과 디렉토리)
- **[sample_design.json](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/examples/sample_design.json)**:
  - **역할**: 프레젠테이션 자동 생성 파이프라인이 정상적으로 동작하는지 가장 먼저 테스트해보기 위한 뼈대 JSON 구조입니다.
- **[simulation_design.json](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/examples/simulation_design.json)**:
  - **역할**: 차트, 대량 텍스트 단락, 종결 아키타입 등이 실제 비즈니스 보고서 요구 조건에 맞게 복합 적용되었을 때 오류 없이 렌더링 되는지 검증하기 위한 고부하 시뮬레이션용 데이터 파일입니다.

---

## 🛠️ 개발 환경 구축

```bash
pip install -r requirements.txt
```
테스트 실행이 필요하면 추가로 다음 패키지를 설치합니다.
```bash
pip install -r requirements-test.txt
```

---

## 💻 사용법

### 1. 기본 템플릿 생성
```bash
python src/create_base_template.py
```

### 2. PPTX 빌드 파이프라인 단독 실행 (CLI 모드)
```bash
python src/build_ppt.py -i <입력_JSON_경로> -o <출력_PPTX_경로>
```
*예시:*
```bash
python src/build_ppt.py -i examples/simulation_design.json -o examples/simulation_output.pptx
```

### 3. Interactive Web Studio 실행 (권장)
시각적인 UI와 실시간 미리보기를 통해 프레젠테이션을 편집하고 다운로드할 수 있습니다.

**터미널 1 (백엔드 API 서버):**
```bash
python src/api.py
```

**터미널 2 (프론트엔드 React 서버):**
```bash
cd frontend
npm run dev
```
브라우저에서 `http://localhost:5173` 으로 접속하세요.

**Web Studio 주요 기능**
- 13종 슬라이드 아키타입 전용 에디터 (Chart, SWOT, Timeline, KeyMetrics, Table, TeamProfile 등)
- 실시간 프리뷰 (Light / Dark 테마 전환 지원)
- PPT 생성 시 Light / Dark 테마 선택 가능
- 이미지 아키타입(`CoverWithImage`, `TextAndImage`) 이미지 경로 입력 지원
- **JSON 설계도 내보내기**: 현재 작업 중인 내용을 schema-compliant JSON으로 복사 (AI 에이전트 연동에 최적)

**Web Studio 입력 포맷 참고**
- `Chart`: 첫 줄은 `Q1,Q2,Q3`처럼 카테고리, 이후 줄은 `매출,10,20,30`처럼 시리즈명과 값을 입력합니다.
- `PositioningMap`: 각 줄을 `라벨,X,Y` 형식으로 입력합니다. X/Y는 -100~100 범위입니다.
- `Donut`: 첫 줄은 중앙 텍스트, 이후 줄은 주변 항목입니다.

---

## 🤖 에이전트 연동 가이드
이 저장소를 사용하는 AI 에이전트는 기획 작업 시 반드시 [AI_INSTRUCTIONS.md](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/AI_INSTRUCTIONS.md) 지시서를 먼저 숙지하고, `templates/Catalog/` 내의 규격을 바탕으로 설계도를 구성해야 합니다.

**추천 워크플로우 (2025년 기준)**
1. Web Studio에서 슬라이드를 작성
2. **"JSON 내보내기"** 버튼으로 schema-compliant JSON 추출
3. 추출한 JSON을 AI 에이전트에게 전달하거나, CLI로 바로 빌드
   ```bash
   python src/build_ppt.py -i design.json -o result.pptx
   ```
