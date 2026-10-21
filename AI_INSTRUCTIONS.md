# AI Agent Instructions for PPT Automate

이 문서는 AI 에이전트(Codex, Claude, Gemini, Antigravity 등)가 선언적 JSON 설계도를 기반으로 파워포인트(.pptx) 프레젠테이션을 기획하고 생성할 때 준수해야 할 핵심 지침서입니다.

---

## 🎯 프로젝트 철학: "설계(Design)와 빌드(Build)의 분리"
당신(AI)은 프레젠테이션의 **'구조와 내용(JSON)'** 설계에만 집중하십시오. 복잡한 폰트 적용(Pretendard), 테마 색상(Light/Dark 스위칭), 이미지 크롭(Cover Fit), 슬라이드별 최적 색상 대비 등 시각적 렌더링 작업은 [build_ppt.py](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/src/build_ppt.py) 파이썬 엔진이 자동으로 처리합니다.

---

## 🧠 기본 워크플로우 (2025년 기준 최신)

### 추천 워크플로우: Web Studio + JSON Export

1. **Web Studio에서 설계**
   - `frontend/`에서 Web Studio를 실행합니다.
   - 13종 이상의 아키타입에 **전용 에디터**가 제공됩니다 (Chart, SWOT, Timeline, KeyMetrics, Table, TeamProfile 등).
   - 실시간 프리뷰에서 Light/Dark를 전환하며 확인할 수 있습니다.

2. **JSON 설계도 추출 (가장 강력한 기능)**
   - 편집이 완료되면 **"📋 JSON 내보내기"** 버튼을 누릅니다.
   - schema-compliant JSON이 클립보드에 복사됩니다.
   - 이 JSON은 AI 에이전트에게 바로 전달하거나, CLI에서 사용할 수 있습니다.

3. **빌드**
   ```bash
   python src/build_ppt.py -i design.json -o result.pptx -m light   # 또는 dark
   ```

### 대안 워크플로우
- Web Studio에서 바로 **PPTX 다운로드** (생성 테마 Light/Dark 선택 가능)
- 이미지 아키타입 사용 시 이미지 경로 직접 입력 지원
- 고급 사용자는 여전히 `theme.json` + CLI 조합 사용 가능

---

## 📂 폴더 구조 안내
- **[src/](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/src)**: 파이프라인 엔진([build_ppt.py](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/src/build_ppt.py))과 마스터 템플릿 생성기([create_base_template.py](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/src/create_base_template.py))가 위치합니다.
- **[schemas/](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/schemas)**: JSON 검증용 스키마([ppt_schema.json](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/schemas/ppt_schema.json))가 위치합니다. 설계도는 반드시 이 규격을 지켜야 합니다.
- **[templates/](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/templates)**: 빌드의 뼈대가 되는 `base.pptx`와 디자인 프리뷰용 웹 리소스([Catalog/](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/templates/Catalog))가 위치합니다.
- **`examples/`**: AI가 생성할 JSON 설계도와 빌드된 `.pptx` 결과물을 저장하는 권장 디렉토리입니다.

---

## 📝 슬라이드 아키타입(Archetype) 가이드

JSON 최상위에는 `slides` 배열이 위치하며, 각 슬라이드 객체는 반드시 `archetype`을 가져야 합니다.

### 1. `Cover` (표지)
- **비주얼**: 브랜드 테마 모드에 맞춰 색상이 자동 렌더링됩니다.
  - Light 테마: 대비를 극대화하기 위해 어두운 배경(Primary/Neutral-900)에 흰색 텍스트로 임팩트를 부여합니다.
  - Dark 테마: 테마의 다크 배경(`bg-default`)에 맞춰 렌더링됩니다.
- **필드**: `title` (필수, 텍스트), `subtitle` (선택, 텍스트)

### 2. `CoverWithImage` (배경 이미지 표지)
- **비주얼**: 지정된 배경 이미지를 전체 슬라이드 영역(16:9)에 맞춰 찌그러짐 없이 꽉 채웁니다(**Cover 방식 크롭 적용**). 이미지 위에 반투명 검은색 오버레이를 얹어, 중앙 흰색 제목의 시인성을 극대화합니다.
- **필드**: `title` (필수), `subtitle` (선택), `image_path` (필수, 이미지 경로)

### 3. `TitleBody` (일반 본문)
- **비주얼**: 테마의 기본 배경색(`bg-default`) 및 기본 텍스트 스타일(`text-default`, `text-muted`)이 적용됩니다.
- **필드**: `title` (필수), `content` (필수, 텍스트 문자열의 배열)
- **참고**: `content` 배열의 각 항목은 개별적인 글머리 기호(단락)로 자동 구성됩니다.

### 4. `TextAndImage` (텍스트 및 이미지 좌우 분할)
- **비주얼**: 슬라이드 좌우 2분할 구조. 좌측에는 제목과 본문 텍스트가 배치되고, 우측에는 지정된 이미지 파일이 16:9 Cover 방식으로 정교하게 크롭 배치되어 디자인의 균형을 맞춥니다.
- **필드**: `title` (필수), `content` (선택, 본문 배열), `image_path` (필수, 이미지 경로)

### 5. `Chart` (데이터 시각화 본문)
- **비주얼**: 테마의 `bg-default` 배경에 삽입되며, 테마의 브랜드 컬러(Primary, Secondary, Accent)가 차트 시리즈의 색상으로 순서대로 자동 대입됩니다.
- **필드**: `title` (필수), `chart` (필수, 객체)
- **Chart 객체 구조**:
  - `type`: 차트 종류 (예: `COLUMN`, `STACKED COLUMN`, `HORIZONTAL BAR` 등)
  - `categories`: X축 범주 라벨의 배열 (예: `["A사", "B사", "C사"]`)
  - `series`: 데이터 시리즈 객체(`name`, `values` 배열)의 리스트. 브랜드 컬러가 자동 매핑됩니다.

### 6. `Closing` (종결 슬라이드)
- **비주얼**: 표지(`Cover`)와 디자인 통일성을 이루는 어두운 대비의 배경과 대형 텍스트 레이아웃입니다.
- **필드**: `title` (필수) (예: "감사합니다", "Q&A"), `subtitle` (선택)

### 7. 고급 다이어그램 레이아웃 12종 (기본 텍스트 외)
정보 전달력을 극대화할 수 있는 다이어그램 전용 아키타입들입니다.
- **[기본 배열형]**: `TwoColumn`, `ThreeColumn`, `BeforeAfter`, `StepFlow`, `Donut`, `Quadrant`, `PositioningMap`
  - **필드**: `title` (필수), `content` (문장들의 단순 배열)
- **[복합 구조형]** (JSON 작성 시 특정 객체 구조 요구):
  - `Timeline`: `milestones` 배열 (각 객체는 `year`, `title`, `description` 포함)
  - `SWOT`: `swot` 객체 (내부에 `strength`, `weakness`, `opportunity`, `threat` 객체를 가지며 각각 `items` 배열 포함)
  - `KeyMetrics`: `metrics` 배열 (각 객체는 `title`, `value`, `description` 포함)
  - `Table`: `table` 객체 (내부에 `headers` 문자열 배열, `rows` 이중 배열 포함)
  - `TeamProfile`: `members` 배열 (각 객체는 `name`, `role`, `description` 포함)

---

## 🖼️ 이미지 배치 정책 (Cover Mode)
- 모든 이미지 아키타입(`CoverWithImage`, `TextAndImage` 등)은 미적 완성도를 유지하기 위해 **"Cover (강제 크롭)"** 방식을 채택합니다.
- 엔진 내부적으로 이미지 고유의 비율을 자동 판단하여, 레이아웃에 지정된 영역을 빈틈없이 꽉 채우도록 좌우 또는 상하를 균등하게 자동 크롭합니다. 이에 따라 이미지가 찌그러지거나(Stretch) 혹은 주변에 여백이 남는 현상(Letterbox)이 근본적으로 차단됩니다.

---

## ⚠️ 제약 및 주의사항
1. **규격 및 비율**: 모든 슬라이드 레이아웃은 **16:9 비율**로 고정 설계 및 렌더링됩니다.
2. **스키마 검증**: 데이터 타입 누락이나 구조적 오류는 파이프라인 검증 에러(ValidationError)를 발생시키므로, 빌드 전에 반드시 [ppt_schema.json](file:///C:/Users/chanp/Desktop/Develop/PPT_Automate/schemas/ppt_schema.json)을 활용해 검증해야 합니다.
3. **차트 데이터 대칭**: 차트 설계 시 `categories` 배열 길이와 `series` 내 각 `values` 배열의 길이는 항상 같아야 합니다.
