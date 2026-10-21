import { useState } from 'react';
import SlidePreview from './SlidePreview';
import './App.css';

// Slide Archetypes mapped from our ppt_schema.json with Korean labels
const ARCHETYPES_MAP: Record<string, string> = {
  Cover: '표지 (Cover)',
  TitleBody: '기본 본문 (TitleBody)',
  Closing: '종결 슬라이드 (Closing)',
  Chart: '데이터 차트 (Chart)',
  CoverWithImage: '이미지 꽉찬 표지 (CoverWithImage)',
  TextAndImage: '텍스트 & 이미지 (TextAndImage)',
  TwoColumn: '2단 텍스트 (TwoColumn)',
  ThreeColumn: '3단 카드 (ThreeColumn)',
  BeforeAfter: '전/후 비교 (BeforeAfter)',
  StepFlow: '프로세스 흐름 (StepFlow)',
  Donut: '도넛 차트 (Donut)',
  Quadrant: '4사분면 매트릭스 (Quadrant)',
  PositioningMap: '포지셔닝 맵 (PositioningMap)',
  Timeline: '타임라인/연혁 (Timeline)',
  SWOT: 'SWOT 분석 (SWOT)',
  KeyMetrics: '핵심 지표 대시보드 (KeyMetrics)',
  Table: '데이터 표 (Table)',
  TeamProfile: '조직도/팀원 소개 (TeamProfile)'
};
const ARCHETYPES = Object.keys(ARCHETYPES_MAP);

interface LegacySlideData {
  id: string;
  archetype: string;
  title: string;
  content: string;
  image_path?: string;
}

type GenerateSlidePayload = LegacySlideData;

interface SwotExport {
  strength: { items: string[] };
  weakness: { items: string[] };
  opportunity: { items: string[] };
  threat: { items: string[] };
}

interface ExportSlideData {
  archetype: string;
  title: string;
  image_path?: string;
  content?: string[];
  subtitle?: string;
  milestones?: { year: string; title: string }[];
  swot?: SwotExport;
  metrics?: { title: string; value: string }[];
  table?: { headers: string[]; rows: string[][] };
  members?: { name: string; role: string }[];
}

interface ColumnDraft {
  title: string;
  content: string[];
}

function App() {
  const [slides, setSlides] = useState<LegacySlideData[]>([
    { id: '1', archetype: 'Cover', title: 'PPT 자동화의 미래', content: '인터랙티브 웹 스튜디오 구축' }
  ]);
  const [activeSlideId, setActiveSlideId] = useState<string>('1');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [aiTone, setAiTone] = useState<string>('보고서 (명확한 개조식)');
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>('light'); // Phase 3: 프리뷰 테마
  const [exportTheme, setExportTheme] = useState<'light' | 'dark'>('light');   // Phase 3: 실제 PPT 생성 테마
  const [jsonCopied, setJsonCopied] = useState(false); // Phase 3 마무리: JSON 복사 피드백

  const activeSlide = slides.find(s => s.id === activeSlideId) as LegacySlideData | undefined;

  const handleAddSlide = () => {
    const newSlide: LegacySlideData = {
      id: Date.now().toString(),
      archetype: 'TitleBody',
      title: '새 슬라이드',
      content: '내용을 입력하세요...'
    };
    setSlides([...slides, newSlide]);
    setActiveSlideId(newSlide.id);
  };

  const updateSlide = (updates: Partial<LegacySlideData>) => {
    setSlides(slides.map(s => 
      s.id === activeSlideId ? { ...s, ...updates } : s
    ));
  };

  const handleDownload = async () => {
    setIsGenerating(true);
    try {
      // Phase 3: 이미지 경로와 생성 테마를 함께 전송
      const payload = {
        slides: slides.map((slide): GenerateSlidePayload => {
          const base: GenerateSlidePayload = {
            id: slide.id,
            archetype: slide.archetype,
            title: slide.title,
            content: slide.content,
          };

          // Phase 3: 이미지 아키타입 지원
          if (['CoverWithImage', 'TextAndImage'].includes(slide.archetype) && slide.image_path) {
            base.image_path = slide.image_path;
          }

          return base;
        }),
        theme_mode: exportTheme   // Phase 3: Light / Dark 전달
      };

      const response = await fetch('http://localhost:8000/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) {
        let errorMessage = 'PPT 생성에 실패했습니다.';
        try {
          const errorData = await response.json();
          if (errorData.detail) errorMessage = errorData.detail;
          else if (errorData.error) errorMessage = errorData.error;
        } catch {
          // JSON 파싱 실패 시 기본 메시지 사용
        }
        throw new Error(errorMessage);
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Presentation.pptx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      alert('PPT 생성 실패:\n' + message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleEnhance = async () => {
    if (!activeSlide) return;
    setIsEnhancing(true);
    try {
      const response = await fetch('http://localhost:8000/api/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: activeSlide.content, tone: aiTone })
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || '문장 다듬기에 실패했습니다.');
      }
      const data = await response.json();
      updateSlide({ content: data.enhanced_text });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      alert('AI 문장 다듬기 실패:\n' + message);
    } finally {
      setIsEnhancing(false);
    }
  };

  // Phase 3: JSON 설계도 내보내기 (마무리 버전 - 더 높은 품질)
  const handleExportJson = () => {
    try {
      const design = {
        slides: slides.map((slide): ExportSlideData => {
          const base: ExportSlideData = {
            archetype: slide.archetype,
            title: slide.title || 'Untitled',
          };

          const points = (slide.content || '').split('\n').map((p: string) => p.trim()).filter(Boolean);

          // 이미지 아키타입
          if (['CoverWithImage', 'TextAndImage'].includes(slide.archetype)) {
            if (slide.image_path) base.image_path = slide.image_path;
            if (points.length > 0) base.content = points;
          }
          // 기본 콘텐츠 아키타입
          else if (['Cover', 'Closing', 'TitleBody'].includes(slide.archetype)) {
            if (points.length > 0) base.content = points;
            if (['Cover', 'Closing'].includes(slide.archetype) && points.length > 0) {
              base.subtitle = points[0];
              if (points.length > 1) base.content = points.slice(1);
            }
          }
          // 전용 에디터가 있는 고급 아키타입들 (더 나은 구조로 변환 시도)
          else if (slide.archetype === 'Timeline') {
            base.milestones = points.map((p: string, i: number) => ({
              year: String(2024 + i),
              title: p
            }));
          } 
          else if (slide.archetype === 'SWOT') {
            const labels: (keyof SwotExport)[] = ['strength', 'weakness', 'opportunity', 'threat'];
            const swot: SwotExport = { strength: { items: [] }, weakness: { items: [] }, opportunity: { items: [] }, threat: { items: [] } };
            points.forEach((p: string, i: number) => {
              if (labels[i]) swot[labels[i]].items.push(p);
            });
            base.swot = swot;
          } 
          else if (slide.archetype === 'KeyMetrics') {
            const metrics = [];
            for (let i = 0; i < points.length; i += 2) {
              metrics.push({
                title: points[i],
                value: points[i + 1] || '',
              });
            }
            base.metrics = metrics;
          } 
          else if (slide.archetype === 'Table') {
            if (points.length > 0) {
              base.table = {
                headers: points[0].split(',').map((h: string) => h.trim()),
                rows: points.slice(1).map((row: string) => row.split(',').map((c: string) => c.trim()))
              };
            }
          } 
          else if (slide.archetype === 'TeamProfile') {
            const members = [];
            for (let i = 0; i < points.length; i += 2) {
              members.push({
                name: points[i],
                role: points[i + 1] || '담당 업무'
              });
            }
            base.members = members;
          } 
          else {
            // 기타 (TwoColumn, ThreeColumn, StepFlow 등)
            if (points.length > 0) base.content = points;
          }

          return base;
        })
      };

      const jsonString = JSON.stringify(design, null, 2);

      const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text).then(() => {
          setJsonCopied(true);
          setTimeout(() => setJsonCopied(false), 1800);
        }).catch(() => {
          // Fallback
          const textarea = document.createElement('textarea');
          textarea.value = text;
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          document.body.removeChild(textarea);
          setJsonCopied(true);
          setTimeout(() => setJsonCopied(false), 1800);
        });
      };

      copyToClipboard(jsonString);

    } catch (e) {
      console.error(e);
      alert('JSON 내보내기 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="app-container fade-in">
      
      {/* 1. Sidebar (Slide List) */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <h1>PPT 스튜디오</h1>
        </div>
        <div className="slide-list">
          {slides.map((slide, index) => (
            <div 
              key={slide.id} 
              className={`slide-item ${activeSlideId === slide.id ? 'active' : ''}`}
              onClick={() => setActiveSlideId(slide.id)}
            >
              <div className="slide-item-title">{index + 1}. {slide.title || '제목 없음'}</div>
              <div className="slide-item-type">{ARCHETYPES_MAP[slide.archetype] || slide.archetype}</div>
            </div>
          ))}
        </div>
        <button className="add-slide-btn" onClick={handleAddSlide}>
          + 슬라이드 추가
        </button>
      </aside>

      {/* 2. Editor Panel */}
      <section className="editor-panel">
        <div className="editor-header">
          <h2>슬라이드 편집</h2>
        </div>
        
        {activeSlide ? (
          <div className="editor-content fade-in" key={activeSlide.id}>
            <div className="form-group">
              <label>슬라이드 레이아웃</label>
              <select 
                value={activeSlide.archetype} 
                onChange={(e) => updateSlide({ archetype: e.target.value })}
              >
                {ARCHETYPES.map(arch => (
                  <option key={arch} value={arch}>{ARCHETYPES_MAP[arch]}</option>
                ))}
              </select>
            </div>
            
            <div className="form-group">
              <label>슬라이드 제목</label>
              <input 
                type="text" 
                value={activeSlide.title} 
                onChange={(e) => updateSlide({ title: e.target.value })}
                placeholder="슬라이드 제목을 입력하세요..."
              />
            </div>
            
            <div className="form-group">
              <label>슬라이드 내용</label>

              {/* Special editor for Chart - Phase 2 improvement */}
              {activeSlide.archetype === 'Chart' ? (
                <ChartEditor 
                  content={activeSlide.content} 
                  onChange={(newContent) => updateSlide({ content: newContent })} 
                />
              ) : activeSlide.archetype === 'SWOT' ? (
                <SwotEditor 
                  content={activeSlide.content} 
                  onChange={(newContent) => updateSlide({ content: newContent })} 
                />
              ) : activeSlide.archetype === 'Timeline' ? (
                <TimelineEditor 
                  content={activeSlide.content} 
                  onChange={(newContent) => updateSlide({ content: newContent })} 
                />
              ) : activeSlide.archetype === 'KeyMetrics' ? (
                <KeyMetricsEditor 
                  content={activeSlide.content} 
                  onChange={(newContent) => updateSlide({ content: newContent })} 
                />
              ) : activeSlide.archetype === 'Table' ? (
                <TableEditor 
                  content={activeSlide.content} 
                  onChange={(newContent) => updateSlide({ content: newContent })} 
                />
              ) : activeSlide.archetype === 'TeamProfile' ? (
                <TeamProfileEditor 
                  content={activeSlide.content} 
                  onChange={(newContent) => updateSlide({ content: newContent })} 
                />
              ) : activeSlide.archetype === 'TwoColumn' ? (
                <TwoColumnEditor content={activeSlide.content} onChange={(c) => updateSlide({ content: c })} />
              ) : activeSlide.archetype === 'ThreeColumn' ? (
                <ThreeColumnEditor content={activeSlide.content} onChange={(c) => updateSlide({ content: c })} />
              ) : activeSlide.archetype === 'BeforeAfter' ? (
                <BeforeAfterEditor content={activeSlide.content} onChange={(c) => updateSlide({ content: c })} />
              ) : activeSlide.archetype === 'StepFlow' ? (
                <StepFlowEditor content={activeSlide.content} onChange={(c) => updateSlide({ content: c })} />
              ) : activeSlide.archetype === 'Donut' ? (
                <DonutEditor content={activeSlide.content} onChange={(c) => updateSlide({ content: c })} />
              ) : activeSlide.archetype === 'Quadrant' ? (
                <QuadrantEditor content={activeSlide.content} onChange={(c) => updateSlide({ content: c })} />
              ) : activeSlide.archetype === 'PositioningMap' ? (
                <PositioningMapEditor content={activeSlide.content} onChange={(c) => updateSlide({ content: c })} />
              ) : activeSlide.archetype.includes('Image') ? (
                <>
                  <div style={{ 
                    padding: '0.6rem 0.75rem', 
                    background: 'rgba(59,130,246,0.08)', 
                    border: '1px dashed #3b82f6', 
                    borderRadius: '6px', 
                    color: '#60a5fa', 
                    fontSize: '0.85rem',
                    marginBottom: '0.5rem' 
                  }}>
                    📸 이미지 경로 (로컬 파일 경로 지원)
                  </div>

                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <input
                      type="text"
                      value={activeSlide.image_path || ''}
                      onChange={(e) => updateSlide({ image_path: e.target.value })}
                      placeholder="C:\Users\...\image.jpg 또는 ./assets/hero.png"
                      style={{ 
                        flex: 1, 
                        padding: '7px 10px', 
                        background: '#1e293b', 
                        border: '1px solid #334155', 
                        color: 'white', 
                        borderRadius: 6,
                        fontSize: '13px'
                      }}
                    />
                    {activeSlide.image_path && (
                      <button 
                        onClick={() => updateSlide({ image_path: undefined })}
                        style={{ 
                          padding: '4px 8px', 
                          background: '#334155', 
                          border: 'none', 
                          color: '#f87171', 
                          borderRadius: 4, 
                          fontSize: '12px',
                          cursor: 'pointer'
                        }}
                      >
                        지우기
                      </button>
                    )}
                  </div>

                  {activeSlide.image_path && (
                    <div style={{ 
                      fontSize: '11px', 
                      color: '#4ade80', 
                      marginTop: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      ✓ 경로 설정됨
                    </div>
                  )}

                  <textarea 
                    value={activeSlide.content} 
                    onChange={(e) => updateSlide({ content: e.target.value })}
                    placeholder="이미지 위/아래에 표시할 텍스트 (선택)"
                    rows={2}
                    style={{ marginTop: '0.5rem', fontSize: '13px' }}
                  />
                </>
              ) : (
                <>
                  {activeSlide.archetype === 'Donut' && (
                    <div style={{ padding: '0.75rem', background: 'rgba(16,185,129,0.1)', borderRadius: '8px', color: '#34d399', fontSize: '0.8rem', marginBottom: '0.5rem' }}>
                      📊 도넛 데이터는 줄바꿈으로 입력하세요.
                    </div>
                  )}
                  <textarea 
                    value={activeSlide.content} 
                    onChange={(e) => updateSlide({ content: e.target.value })}
                    placeholder="주요 내용이나 데이터를 입력하세요..."
                    rows={6}
                  />
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="editor-content" style={{alignItems: 'center', justifyContent: 'center'}}>
            <p style={{color: 'var(--text-tertiary)'}}>편집할 슬라이드를 선택하세요</p>
          </div>
        )}
      </section>

      {/* 3. Preview Panel */}
      <section className="preview-panel">
        <div className="preview-container">
          {activeSlide ? (
            <SlidePreview slide={activeSlide} theme={previewTheme} />
          ) : (
            <div className="preview-placeholder">
              <span>미리보기가 없습니다</span>
            </div>
          )}
        </div>
        
        <div className="preview-toolbar" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <select 
            value={aiTone} 
            onChange={(e) => setAiTone(e.target.value)}
            style={{ background: 'rgba(255,255,255,0.1)', color: 'white', border: '1px solid rgba(255,255,255,0.2)', width: 'auto' }}
          >
            <option value="보고서 (명확한 개조식)" style={{color: 'black'}}>보고서 톤 (개조식)</option>
            <option value="제안서 (설득력 있게)" style={{color: 'black'}}>제안서 톤 (설득력)</option>
            <option value="캐주얼 (부드럽게)" style={{color: 'black'}}>캐주얼 톤 (부드럽게)</option>
          </select>

          <button 
            onClick={handleEnhance} 
            disabled={isEnhancing || !activeSlide?.content}
            style={{background: 'rgba(255,255,255,0.1)', color: 'white', border: '1px solid rgba(255,255,255,0.2)'}}
          >
            {isEnhancing ? '⏳ 처리 중...' : '✨ AI 문장 다듬기'}
          </button>

          <button 
            onClick={handleExportJson}
            title="현재 슬라이드를 schema-compliant JSON으로 복사합니다"
            style={{background: 'rgba(255,255,255,0.1)', color: 'white', border: '1px solid rgba(255,255,255,0.2)'}}
          >
            {jsonCopied ? '✅ 복사됨!' : '📋 JSON 내보내기'}
          </button>

          {/* Phase 3: 프리뷰 테마 토글 */}
          <div style={{ display: 'flex', background: 'rgba(255,255,255,0.1)', borderRadius: 6, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.2)' }}>
            <button 
              onClick={() => setPreviewTheme('light')}
              style={{ 
                padding: '4px 10px', 
                background: previewTheme === 'light' ? 'rgba(255,255,255,0.25)' : 'transparent',
                color: 'white', 
                border: 'none',
                fontSize: 12
              }}
            >
              Light
            </button>
            <button 
              onClick={() => setPreviewTheme('dark')}
              style={{ 
                padding: '4px 10px', 
                background: previewTheme === 'dark' ? 'rgba(255,255,255,0.25)' : 'transparent',
                color: 'white', 
                border: 'none',
                fontSize: 12
              }}
            >
              Dark
            </button>
          </div>

          {/* Phase 3: PPT 생성 테마 선택 (Light/Dark) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'white' }}>
            생성 테마:
            <select 
              value={exportTheme} 
              onChange={(e) => setExportTheme(e.target.value as 'light' | 'dark')}
              style={{ background: 'rgba(255,255,255,0.15)', color: 'white', border: '1px solid rgba(255,255,255,0.3)', borderRadius: 4, padding: '3px 6px' }}
            >
              <option value="light" style={{color: 'black'}}>Light</option>
              <option value="dark" style={{color: 'black'}}>Dark</option>
            </select>
          </div>

          <button 
            className="primary" 
            onClick={handleDownload}
            disabled={isGenerating}
            style={{boxShadow: '0 0 15px rgba(59, 130, 246, 0.5)'}}
          >
            {isGenerating ? 'PPT 생성 중...' : '📥 PPTX 다운로드'}
          </button>
        </div>
      </section>

    </div>
  );
}

// ======================================================
// ChartEditor - Phase 2: 전용 차트 데이터 에디터
// ======================================================
interface ChartEditorProps {
  content: string;
  onChange: (newContent: string) => void;
}

function ChartEditor({ content, onChange }: ChartEditorProps) {
  // 현재 content를 파싱해서 상태로 관리 (간단한 포맷: 첫 줄 = categories, 이후 = seriesName, value1,value2...)
  const parseContent = (text: string) => {
    const lines = text.split('\n').filter(l => l.trim());
    if (lines.length === 0) {
      return { categories: [], series: [] as { name: string; values: string }[] };
    }
    const categories = lines[0].split(',').map(s => s.trim());
    const series = lines.slice(1).map(line => {
      const parts = line.split(',');
      return {
        name: parts[0]?.trim() || '',
        values: parts.slice(1).join(',')
      };
    });
    return { categories, series };
  };

  const { categories, series } = parseContent(content);

  const updateContent = (newCategories: string[], newSeries: { name: string; values: string }[]) => {
    const lines = [
      newCategories.join(', '),
      ...newSeries.map(s => `${s.name},${s.values}`)
    ];
    onChange(lines.join('\n'));
  };

  const handleCategoryChange = (index: number, value: string) => {
    const newCats = [...categories];
    newCats[index] = value;
    updateContent(newCats, series);
  };

  const addCategory = () => {
    updateContent([...categories, '새 항목'], series);
  };

  const removeCategory = (index: number) => {
    const newCats = categories.filter((_, i) => i !== index);
    const newSeries = series.map(s => {
      const vals = s.values.split(',').filter((_, i) => i !== index);
      return { ...s, values: vals.join(',') };
    });
    updateContent(newCats, newSeries);
  };

  const handleSeriesNameChange = (sIndex: number, name: string) => {
    const newSeries = [...series];
    newSeries[sIndex] = { ...newSeries[sIndex], name };
    updateContent(categories, newSeries);
  };

  const handleSeriesValuesChange = (sIndex: number, values: string) => {
    const newSeries = [...series];
    newSeries[sIndex] = { ...newSeries[sIndex], values };
    updateContent(categories, newSeries);
  };

  const addSeries = () => {
    updateContent(categories, [...series, { name: '시리즈', values: categories.map(() => '0').join(',') }]);
  };

  const removeSeries = (index: number) => {
    updateContent(categories, series.filter((_, i) => i !== index));
  };

  return (
    <div style={{ border: '1px solid #334155', borderRadius: 8, padding: 12, background: '#0f172a' }}>
      <div style={{ marginBottom: 12 }}>
        <strong style={{ color: '#94a3b8' }}>카테고리 (X축)</strong>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
          {categories.map((cat, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', background: '#1e293b', borderRadius: 4, padding: '2px 6px' }}>
              <input
                value={cat}
                onChange={(e) => handleCategoryChange(i, e.target.value)}
                style={{ background: 'transparent', border: 'none', color: 'white', width: 90 }}
              />
              <button onClick={() => removeCategory(i)} style={{ color: '#f87171', background: 'none', border: 'none', cursor: 'pointer' }}>×</button>
            </div>
          ))}
          <button onClick={addCategory} style={{ fontSize: 12, padding: '2px 8px' }}>+ 항목 추가</button>
        </div>
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <strong style={{ color: '#94a3b8' }}>시리즈 (데이터)</strong>
          <button onClick={addSeries} style={{ fontSize: 12, padding: '2px 8px' }}>+ 시리즈 추가</button>
        </div>

        {series.length === 0 && (
          <div style={{ color: '#64748b', fontSize: 13 }}>시리즈를 추가해주세요.</div>
        )}

        {series.map((s, si) => (
          <div key={si} style={{ background: '#1e293b', padding: 8, borderRadius: 6, marginBottom: 8 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
              <input
                value={s.name}
                onChange={(e) => handleSeriesNameChange(si, e.target.value)}
                placeholder="시리즈 이름"
                style={{ flex: 1, background: '#334155', border: '1px solid #475569', color: 'white', padding: '4px 8px', borderRadius: 4 }}
              />
              <button onClick={() => removeSeries(si)} style={{ color: '#f87171', background: 'none', border: 'none' }}>삭제</button>
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>값 (카테고리 순서대로, 콤마 구분)</div>
            <input
              value={s.values}
              onChange={(e) => handleSeriesValuesChange(si, e.target.value)}
              placeholder={categories.map(() => '0').join(', ')}
              style={{ width: '100%', background: '#0f172a', border: '1px solid #475569', color: '#e2e8f0', padding: '6px 8px', borderRadius: 4 }}
            />
          </div>
        ))}
      </div>

      <div style={{ fontSize: 11, color: '#64748b', marginTop: 8 }}>
        ※ 이 데이터는 현재 텍스트 형태로 저장되며, PPT 생성 시 백엔드가 처리합니다.
      </div>
    </div>
  );
}

// ======================================================
// SwotEditor - Phase 2: SWOT 전용 에디터
// ======================================================
interface SwotEditorProps {
  content: string;
  onChange: (newContent: string) => void;
}

function SwotEditor({ content, onChange }: SwotEditorProps) {
  const quadrants = [
    { key: 'strength', label: 'Strength (강점)', color: '#3b82f6' },
    { key: 'weakness', label: 'Weakness (약점)', color: '#ef4444' },
    { key: 'opportunity', label: 'Opportunity (기회)', color: '#10b981' },
    { key: 'threat', label: 'Threat (위협)', color: '#f97316' },
  ] as const;

  // content를 4개의 배열로 파싱 (줄바꿈 기준으로 4등분하거나, 각 줄을 순서대로 배정)
  const parseContent = (text: string): Record<string, string[]> => {
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const result: Record<string, string[]> = {
      strength: [],
      weakness: [],
      opportunity: [],
      threat: [],
    };

    // 간단 규칙: 4줄 이상이면 4등분, 아니면 순서대로 채움
    if (lines.length >= 4) {
      const chunkSize = Math.ceil(lines.length / 4);
      result.strength = lines.slice(0, chunkSize);
      result.weakness = lines.slice(chunkSize, chunkSize * 2);
      result.opportunity = lines.slice(chunkSize * 2, chunkSize * 3);
      result.threat = lines.slice(chunkSize * 3);
    } else {
      lines.forEach((line, i) => {
        const q = quadrants[i % 4].key;
        result[q].push(line);
      });
    }
    return result;
  };

  const data = parseContent(content);

  const updateContent = (newData: Record<string, string[]>) => {
    // 모든 항목을 순서대로 합쳐서 저장 (백엔드 호환성 유지)
    const allLines = [
      ...newData.strength,
      ...newData.weakness,
      ...newData.opportunity,
      ...newData.threat,
    ];
    onChange(allLines.join('\n'));
  };

  const updateQuadrant = (key: string, items: string[]) => {
    const newData = { ...data, [key]: items };
    updateContent(newData);
  };

  const addItem = (key: string) => {
    const newItems = [...data[key], ''];
    updateQuadrant(key, newItems);
  };

  const updateItem = (key: string, index: number, value: string) => {
    const newItems = [...data[key]];
    newItems[index] = value;
    updateQuadrant(key, newItems);
  };

  const removeItem = (key: string, index: number) => {
    const newItems = data[key].filter((_, i) => i !== index);
    updateQuadrant(key, newItems);
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      {quadrants.map((q) => (
        <div key={q.key} style={{
          background: '#0f172a',
          border: `1px solid ${q.color}40`,
          borderRadius: 8,
          padding: 10
        }}>
          <div style={{ 
            color: q.color, 
            fontWeight: 600, 
            fontSize: 13, 
            marginBottom: 6,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            {q.label}
            <button 
              onClick={() => addItem(q.key)}
              style={{ fontSize: 11, padding: '1px 6px', background: '#1e293b', border: '1px solid #334155' }}
            >
              + 추가
            </button>
          </div>

          {data[q.key].length === 0 && (
            <div style={{ color: '#64748b', fontSize: 12, padding: '4px 0' }}>항목을 추가하세요</div>
          )}

          {data[q.key].map((item, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
              <input
                value={item}
                onChange={(e) => updateItem(q.key, idx, e.target.value)}
                placeholder="내용 입력"
                style={{ 
                  flex: 1, 
                  background: '#1e293b', 
                  border: '1px solid #334155', 
                  color: 'white',
                  padding: '4px 6px',
                  fontSize: 13,
                  borderRadius: 4
                }}
              />
              <button 
                onClick={() => removeItem(q.key, idx)}
                style={{ color: '#f87171', background: 'none', border: 'none', fontSize: 14, cursor: 'pointer' }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ======================================================
// TimelineEditor - Phase 2: 타임라인 전용 에디터
// ======================================================
interface TimelineEditorProps {
  content: string;
  onChange: (newContent: string) => void;
}

function TimelineEditor({ content, onChange }: TimelineEditorProps) {
  const milestones = content.split('\n').map(l => l.trim()).filter(Boolean);

  const updateContent = (newMilestones: string[]) => {
    onChange(newMilestones.join('\n'));
  };

  const updateMilestone = (index: number, value: string) => {
    const newList = [...milestones];
    newList[index] = value;
    updateContent(newList);
  };

  const addMilestone = () => {
    updateContent([...milestones, '']);
  };

  const removeMilestone = (index: number) => {
    updateContent(milestones.filter((_, i) => i !== index));
  };

  return (
    <div>
      <div style={{ marginBottom: 8, color: '#94a3b8', fontSize: 13 }}>
        주요 마일스톤을 시간 순서대로 입력하세요
      </div>

      {milestones.length === 0 && (
        <div style={{ color: '#64748b', marginBottom: 8 }}>마일스톤을 추가해주세요.</div>
      )}

      {milestones.map((m, i) => (
        <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
          <div style={{ 
            width: 28, 
            height: 28, 
            background: '#3b82f6', 
            color: 'white', 
            borderRadius: '50%', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            fontSize: 12,
            flexShrink: 0,
            marginTop: 2
          }}>
            {i + 1}
          </div>
          <input
            value={m}
            onChange={(e) => updateMilestone(i, e.target.value)}
            placeholder="예: 2023년 런칭"
            style={{ 
              flex: 1, 
              background: '#1e293b', 
              border: '1px solid #334155', 
              color: 'white',
              padding: '6px 10px',
              borderRadius: 6
            }}
          />
          <button 
            onClick={() => removeMilestone(i)}
            style={{ color: '#f87171', background: 'none', border: 'none', fontSize: 16, cursor: 'pointer' }}
          >
            ×
          </button>
        </div>
      ))}

      <button 
        onClick={addMilestone} 
        style={{ 
          marginTop: 4, 
          fontSize: 13, 
          padding: '4px 10px',
          background: '#1e293b',
          border: '1px solid #334155'
        }}
      >
        + 마일스톤 추가
      </button>
    </div>
  );
}

// ======================================================
// KeyMetricsEditor - Phase 2: 핵심 지표 대시보드 에디터
// ======================================================
interface KeyMetricsEditorProps {
  content: string;
  onChange: (newContent: string) => void;
}

function KeyMetricsEditor({ content, onChange }: KeyMetricsEditorProps) {
  // 포맷: 제목1\n값1\n설명1\n제목2\n값2\n설명2 ...
  const lines = content.split('\n').map(l => l.trim());

  const metrics: { title: string; value: string; description: string }[] = [];
  for (let i = 0; i < lines.length; i += 3) {
    metrics.push({
      title: lines[i] || '',
      value: lines[i + 1] || '',
      description: lines[i + 2] || '',
    });
  }

  const updateContent = (newMetrics: typeof metrics) => {
    const lines: string[] = [];
    newMetrics.forEach(m => {
      lines.push(m.title, m.value, m.description);
    });
    onChange(lines.join('\n'));
  };

  const updateMetric = (index: number, field: 'title' | 'value' | 'description', value: string) => {
    const newMetrics = [...metrics];
    newMetrics[index] = { ...newMetrics[index], [field]: value };
    updateContent(newMetrics);
  };

  const addMetric = () => {
    updateContent([...metrics, { title: '', value: '', description: '' }]);
  };

  const removeMetric = (index: number) => {
    updateContent(metrics.filter((_, i) => i !== index));
  };

  return (
    <div>
      <div style={{ marginBottom: 8, color: '#94a3b8', fontSize: 13 }}>
        핵심 지표를 입력하세요 (보통 3개 추천)
      </div>

      {metrics.length === 0 && (
        <div style={{ color: '#64748b', marginBottom: 8 }}>지표를 추가해주세요.</div>
      )}

      {metrics.map((m, i) => (
        <div key={i} style={{ 
          background: '#0f172a', 
          border: '1px solid #334155', 
          borderRadius: 8, 
          padding: 10, 
          marginBottom: 8 
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ color: '#64748b', fontSize: 12 }}>지표 {i + 1}</span>
            <button 
              onClick={() => removeMetric(i)}
              style={{ color: '#f87171', background: 'none', border: 'none', fontSize: 14, cursor: 'pointer' }}
            >
              삭제
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 6 }}>
            <input
              value={m.title}
              onChange={(e) => updateMetric(i, 'title', e.target.value)}
              placeholder="지표 이름 (예: 매출)"
              style={{ background: '#1e293b', border: '1px solid #334155', color: 'white', padding: '6px 8px', borderRadius: 4 }}
            />
            <input
              value={m.value}
              onChange={(e) => updateMetric(i, 'value', e.target.value)}
              placeholder="값 (예: 1,250억)"
              style={{ background: '#1e293b', border: '1px solid #334155', color: '#3b82f6', padding: '6px 8px', borderRadius: 4, fontSize: 18, fontWeight: 700 }}
            />
          </div>

          <input
            value={m.description}
            onChange={(e) => updateMetric(i, 'description', e.target.value)}
            placeholder="설명 (선택)"
            style={{ width: '100%', background: '#1e293b', border: '1px solid #334155', color: '#94a3b8', padding: '5px 8px', borderRadius: 4, fontSize: 13 }}
          />
        </div>
      ))}

      <button 
        onClick={addMetric} 
        style={{ 
          fontSize: 13, 
          padding: '4px 12px',
          background: '#1e293b',
          border: '1px solid #334155'
        }}
      >
        + 지표 추가
      </button>
    </div>
  );
}

// ======================================================
// TableEditor - Phase 2: 데이터 표 전용 에디터
// ======================================================
interface TableEditorProps {
  content: string;
  onChange: (newContent: string) => void;
}

function TableEditor({ content, onChange }: TableEditorProps) {
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);

  // 첫 줄 = 헤더, 나머지 = 데이터 행
  const headers = lines.length > 0 ? lines[0].split(',').map(h => h.trim()) : ['항목', '값'];
  const rows = lines.slice(1).map(line => line.split(',').map(c => c.trim()));

  const updateContent = (newHeaders: string[], newRows: string[][]) => {
    const lines = [
      newHeaders.join(','),
      ...newRows.map(row => row.join(','))
    ];
    onChange(lines.join('\n'));
  };

  const updateHeader = (index: number, value: string) => {
    const newHeaders = [...headers];
    newHeaders[index] = value;
    updateContent(newHeaders, rows);
  };

  const updateCell = (rowIndex: number, colIndex: number, value: string) => {
    const newRows = rows.map((row, ri) => 
      ri === rowIndex ? row.map((cell, ci) => ci === colIndex ? value : cell) : row
    );
    updateContent(headers, newRows);
  };

  const addColumn = () => {
    const newHeaders = [...headers, `열${headers.length + 1}`];
    const newRows = rows.map(row => [...row, '']);
    updateContent(newHeaders, newRows);
  };

  const removeColumn = (index: number) => {
    if (headers.length <= 1) return;
    const newHeaders = headers.filter((_, i) => i !== index);
    const newRows = rows.map(row => row.filter((_, i) => i !== index));
    updateContent(newHeaders, newRows);
  };

  const addRow = () => {
    const newRow = headers.map(() => '');
    updateContent(headers, [...rows, newRow]);
  };

  const removeRow = (index: number) => {
    updateContent(headers, rows.filter((_, i) => i !== index));
  };

  return (
    <div style={{ fontSize: 13 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ color: '#94a3b8' }}>표 데이터 편집</span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={addColumn} style={{ fontSize: 12, padding: '2px 8px' }}>+ 열 추가</button>
          <button onClick={addRow} style={{ fontSize: 12, padding: '2px 8px' }}>+ 행 추가</button>
        </div>
      </div>

      {/* 헤더 */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
        {headers.map((h, i) => (
          <div key={i} style={{ flex: 1, display: 'flex' }}>
            <input
              value={h}
              onChange={(e) => updateHeader(i, e.target.value)}
              style={{ flex: 1, background: '#1e293b', border: '1px solid #334155', color: 'white', padding: '4px 6px', borderRadius: 4 }}
            />
            <button onClick={() => removeColumn(i)} style={{ color: '#f87171', marginLeft: 2 }}>×</button>
          </div>
        ))}
      </div>

      {/* 데이터 행 */}
      {rows.length === 0 && <div style={{ color: '#64748b', padding: 4 }}>행을 추가하세요</div>}

      {rows.map((row, ri) => (
        <div key={ri} style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
          {row.map((cell, ci) => (
            <input
              key={ci}
              value={cell}
              onChange={(e) => updateCell(ri, ci, e.target.value)}
              style={{ flex: 1, background: '#0f172a', border: '1px solid #334155', color: '#e2e8f0', padding: '4px 6px', borderRadius: 4 }}
            />
          ))}
          <button onClick={() => removeRow(ri)} style={{ color: '#f87171' }}>×</button>
        </div>
      ))}
    </div>
  );
}

// ======================================================
// TeamProfileEditor - Phase 2: 팀/구성원 소개 에디터
// ======================================================
interface TeamProfileEditorProps {
  content: string;
  onChange: (newContent: string) => void;
}

function TeamProfileEditor({ content, onChange }: TeamProfileEditorProps) {
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);

  // 포맷: 이름1\n역할1\n설명1\n이름2\n역할2...
  const members: { name: string; role: string; description: string }[] = [];
  for (let i = 0; i < lines.length; i += 3) {
    members.push({
      name: lines[i] || '',
      role: lines[i + 1] || '',
      description: lines[i + 2] || '',
    });
  }

  const updateContent = (newMembers: typeof members) => {
    const lines: string[] = [];
    newMembers.forEach(m => {
      lines.push(m.name, m.role, m.description);
    });
    onChange(lines.join('\n'));
  };

  const updateMember = (index: number, field: 'name' | 'role' | 'description', value: string) => {
    const newMembers = [...members];
    newMembers[index] = { ...newMembers[index], [field]: value };
    updateContent(newMembers);
  };

  const addMember = () => {
    updateContent([...members, { name: '', role: '', description: '' }]);
  };

  const removeMember = (index: number) => {
    updateContent(members.filter((_, i) => i !== index));
  };

  return (
    <div>
      <div style={{ marginBottom: 8, color: '#94a3b8', fontSize: 13 }}>
        팀원 정보를 입력하세요 (이름 / 역할 / 간단 설명)
      </div>

      {members.length === 0 && (
        <div style={{ color: '#64748b', marginBottom: 8 }}>팀원을 추가해주세요.</div>
      )}

      {members.map((m, i) => (
        <div key={i} style={{ 
          background: '#0f172a', 
          border: '1px solid #334155', 
          borderRadius: 8, 
          padding: 10, 
          marginBottom: 8 
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ color: '#64748b', fontSize: 12 }}>구성원 {i + 1}</span>
            <button onClick={() => removeMember(i)} style={{ color: '#f87171', background: 'none', border: 'none' }}>삭제</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 6 }}>
            <input
              value={m.name}
              onChange={(e) => updateMember(i, 'name', e.target.value)}
              placeholder="이름"
              style={{ background: '#1e293b', border: '1px solid #334155', color: 'white', padding: '5px 8px', borderRadius: 4 }}
            />
            <input
              value={m.role}
              onChange={(e) => updateMember(i, 'role', e.target.value)}
              placeholder="역할 / 직책"
              style={{ background: '#1e293b', border: '1px solid #334155', color: '#3b82f6', padding: '5px 8px', borderRadius: 4 }}
            />
          </div>

          <input
            value={m.description}
            onChange={(e) => updateMember(i, 'description', e.target.value)}
            placeholder="간단한 소개 (선택)"
            style={{ width: '100%', background: '#1e293b', border: '1px solid #334155', color: '#94a3b8', padding: '5px 8px', borderRadius: 4, fontSize: 13 }}
          />
        </div>
      ))}

      <button 
        onClick={addMember} 
        style={{ fontSize: 13, padding: '4px 12px', background: '#1e293b', border: '1px solid #334155' }}
      >
        + 팀원 추가
      </button>
    </div>
  );
}

// ======================================================
// TwoColumnEditor
// ======================================================
function TwoColumnEditor({ content, onChange }: { content: string; onChange: (c: string) => void }) {
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);
  const col1 = { title: lines[0] || '', content: lines.slice(1, Math.ceil(lines.length / 2)) };
  const col2 = { title: lines[Math.ceil(lines.length / 2)] || '', content: lines.slice(Math.ceil(lines.length / 2) + 1) };

  const update = (c1: ColumnDraft, c2: ColumnDraft) => {
    const lines = [c1.title, ...c1.content, c2.title, ...c2.content];
    onChange(lines.join('\n'));
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
      <div>
        <input value={col1.title} onChange={e => update({ ...col1, title: e.target.value }, col2)} placeholder="왼쪽 제목" style={{ width: '100%', background: '#1e293b', border: '1px solid #334155', color: 'white', padding: 6, marginBottom: 4 }} />
        {col1.content.map((item, i) => <input key={i} value={item} onChange={e => { const nc = [...col1.content]; nc[i] = e.target.value; update({ ...col1, content: nc }, col2); }} style={{ width: '100%', background: '#0f172a', border: '1px solid #334155', color: 'white', padding: 4, marginBottom: 3 }} />)}
        <button onClick={() => update({ ...col1, content: [...col1.content, ''] }, col2)} style={{ fontSize: 12 }}>+ 항목</button>
      </div>
      <div>
        <input value={col2.title} onChange={e => update(col1, { ...col2, title: e.target.value })} placeholder="오른쪽 제목" style={{ width: '100%', background: '#1e293b', border: '1px solid #334155', color: 'white', padding: 6, marginBottom: 4 }} />
        {col2.content.map((item, i) => <input key={i} value={item} onChange={e => { const nc = [...col2.content]; nc[i] = e.target.value; update(col1, { ...col2, content: nc }); }} style={{ width: '100%', background: '#0f172a', border: '1px solid #334155', color: 'white', padding: 4, marginBottom: 3 }} />)}
        <button onClick={() => update(col1, { ...col2, content: [...col2.content, ''] })} style={{ fontSize: 12 }}>+ 항목</button>
      </div>
    </div>
  );
}

// ======================================================
// ThreeColumnEditor (개선됨)
// ======================================================
function ThreeColumnEditor({ content, onChange }: { content: string; onChange: (c: string) => void }) {
  return (
    <div>
      <div style={{ color: '#94a3b8', fontSize: 12, marginBottom: 6 }}>
        3단 카드 — 각 카드의 제목과 내용을 줄바꿈으로 구분해서 입력하세요
      </div>
      <textarea
        value={content}
        onChange={e => onChange(e.target.value)}
        rows={7}
        placeholder={`카드1 제목\n카드1 내용\n카드2 제목\n카드2 내용`}
        style={{ width: '100%', background: '#0f172a', border: '1px solid #334155', color: 'white', padding: 8, borderRadius: 6, fontSize: 13 }}
      />
    </div>
  );
}

// ======================================================
// BeforeAfterEditor (개선됨)
// ======================================================
function BeforeAfterEditor({ content, onChange }: { content: string; onChange: (c: string) => void }) {
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);
  const mid = Math.max(1, Math.ceil(lines.length / 2));
  const beforeItems = lines.slice(0, mid);
  const afterItems = lines.slice(mid);

  const update = (before: string[], after: string[]) => {
    onChange([...before, ...after].join('\n'));
  };

  const addItem = (side: 'before' | 'after') => {
    if (side === 'before') {
      update([...beforeItems, ''], afterItems);
    } else {
      update(beforeItems, [...afterItems, '']);
    }
  };

  const updateItem = (side: 'before' | 'after', index: number, value: string) => {
    if (side === 'before') {
      const newBefore = [...beforeItems];
      newBefore[index] = value;
      update(newBefore, afterItems);
    } else {
      const newAfter = [...afterItems];
      newAfter[index] = value;
      update(beforeItems, newAfter);
    }
  };

  const removeItem = (side: 'before' | 'after', index: number) => {
    if (side === 'before') {
      update(beforeItems.filter((_, i) => i !== index), afterItems);
    } else {
      update(beforeItems, afterItems.filter((_, i) => i !== index));
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      {/* Before */}
      <div style={{ background: '#1e293b', borderRadius: 8, padding: 10, border: '1px solid #475569' }}>
        <div style={{ color: '#94a3b8', fontWeight: 600, fontSize: 13, marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
          Before (이전)
          <button onClick={() => addItem('before')} style={{ fontSize: 11, padding: '1px 6px' }}>+</button>
        </div>
        {beforeItems.map((item, i) => (
          <div key={i} style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
            <input
              value={item}
              onChange={e => updateItem('before', i, e.target.value)}
              placeholder="이전 상황"
              style={{ flex: 1, background: '#0f172a', border: '1px solid #334155', color: 'white', padding: '5px 8px', borderRadius: 4 }}
            />
            <button onClick={() => removeItem('before', i)} style={{ color: '#f87171', fontSize: 14 }}>×</button>
          </div>
        ))}
      </div>

      {/* After */}
      <div style={{ background: '#1e293b', borderRadius: 8, padding: 10, border: '1px solid #3b82f6' }}>
        <div style={{ color: '#3b82f6', fontWeight: 600, fontSize: 13, marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
          After (이후)
          <button onClick={() => addItem('after')} style={{ fontSize: 11, padding: '1px 6px' }}>+</button>
        </div>
        {afterItems.map((item, i) => (
          <div key={i} style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
            <input
              value={item}
              onChange={e => updateItem('after', i, e.target.value)}
              placeholder="개선된 상황"
              style={{ flex: 1, background: '#0f172a', border: '1px solid #334155', color: 'white', padding: '5px 8px', borderRadius: 4 }}
            />
            <button onClick={() => removeItem('after', i)} style={{ color: '#f87171', fontSize: 14 }}>×</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ======================================================
// StepFlowEditor (개선됨)
// ======================================================
function StepFlowEditor({ content, onChange }: { content: string; onChange: (c: string) => void }) {
  const steps = content.split('\n').map(l => l.trim()).filter(Boolean);

  const updateStep = (index: number, value: string) => {
    const newSteps = [...steps];
    newSteps[index] = value;
    onChange(newSteps.join('\n'));
  };

  const addStep = () => onChange([...steps, ''].join('\n'));
  const removeStep = (index: number) => onChange(steps.filter((_, i) => i !== index).join('\n'));

  return (
    <div>
      <div style={{ color: '#94a3b8', fontSize: 12, marginBottom: 8 }}>프로세스 단계를 순서대로 입력하세요</div>
      {steps.map((step, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <div style={{
            width: 26, height: 26, background: '#3b82f6', color: 'white',
            borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12, fontWeight: 600, flexShrink: 0
          }}>
            {i + 1}
          </div>
          <input
            value={step}
            onChange={e => updateStep(i, e.target.value)}
            placeholder={`단계 ${i + 1}`}
            style={{ flex: 1, background: '#1e293b', border: '1px solid #334155', color: 'white', padding: '6px 10px', borderRadius: 6 }}
          />
          <button onClick={() => removeStep(i)} style={{ color: '#f87171', fontSize: 15 }}>×</button>
        </div>
      ))}
      <button onClick={addStep} style={{ fontSize: 12, marginTop: 4 }}>+ 단계 추가</button>
    </div>
  );
}

// ======================================================
// DonutEditor (개선됨)
// ======================================================
function DonutEditor({ content, onChange }: { content: string; onChange: (c: string) => void }) {
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);
  const center = lines[0] || '';
  const items = lines.slice(1);

  return (
    <div>
      <div style={{ color: '#94a3b8', fontSize: 12, marginBottom: 4 }}>중심 텍스트</div>
      <input
        value={center}
        onChange={e => onChange([e.target.value, ...items].join('\n'))}
        placeholder="예: 핵심 목표"
        style={{ width: '100%', marginBottom: 10, background: '#1e293b', border: '1px solid #334155', color: 'white', padding: '6px 10px', borderRadius: 6 }}
      />

      <div style={{ color: '#94a3b8', fontSize: 12, marginBottom: 4 }}>주변 항목 (최대 4개 추천)</div>
      {items.map((item, i) => (
        <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 5 }}>
          <input
            value={item}
            onChange={e => {
              const ni = [...items];
              ni[i] = e.target.value;
              onChange([center, ...ni].join('\n'));
            }}
            placeholder="항목"
            style={{ flex: 1, background: '#0f172a', border: '1px solid #334155', color: 'white', padding: '5px 8px', borderRadius: 4 }}
          />
          <button onClick={() => onChange([center, ...items.filter((_, idx) => idx !== i)].join('\n'))} style={{ color: '#f87171' }}>×</button>
        </div>
      ))}
      <button onClick={() => onChange([center, ...items, ''].join('\n'))} style={{ fontSize: 12 }}>+ 항목 추가</button>
    </div>
  );
}

// ======================================================
// QuadrantEditor (개선됨)
// ======================================================
function QuadrantEditor({ content, onChange }: { content: string; onChange: (c: string) => void }) {
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);
  const labels = ['Q1 (좌상)', 'Q2 (우상)', 'Q3 (좌하)', 'Q4 (우하)'];

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
      {labels.map((label, i) => (
        <div key={i} style={{ background: '#1e293b', borderRadius: 6, padding: 8 }}>
          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>{label}</div>
          <input
            value={lines[i] || ''}
            onChange={e => {
              const nl = [...lines];
              nl[i] = e.target.value;
              onChange(nl.join('\n'));
            }}
            placeholder="제목"
            style={{ width: '100%', background: '#0f172a', border: '1px solid #334155', color: 'white', padding: '5px 8px', borderRadius: 4 }}
          />
        </div>
      ))}
    </div>
  );
}

// ======================================================
// PositioningMapEditor (개선됨)
// ======================================================
function PositioningMapEditor({ content, onChange }: { content: string; onChange: (c: string) => void }) {
  const points = content.split('\n').map(l => l.trim()).filter(Boolean);

  const updatePoint = (index: number, value: string) => {
    const newPoints = [...points];
    newPoints[index] = value;
    onChange(newPoints.join('\n'));
  };

  const addPoint = () => onChange([...points, '새 포인트,0,0'].join('\n'));
  const removePoint = (index: number) => onChange(points.filter((_, i) => i !== index).join('\n'));

  return (
    <div>
      <div style={{ color: '#94a3b8', fontSize: 12, marginBottom: 6 }}>
        형식: 라벨,X,Y (예: 우리회사,60,80) — X/Y는 -100 ~ 100 사이
      </div>
      {points.map((p, i) => (
        <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 5 }}>
          <input
            value={p}
            onChange={e => updatePoint(i, e.target.value)}
            placeholder="라벨, X, Y"
            style={{ flex: 1, background: '#1e293b', border: '1px solid #334155', color: 'white', padding: '5px 8px', borderRadius: 4 }}
          />
          <button onClick={() => removePoint(i)} style={{ color: '#f87171' }}>×</button>
        </div>
      ))}
      <button onClick={addPoint} style={{ fontSize: 12 }}>+ 포인트 추가</button>
    </div>
  );
}

export default App;
