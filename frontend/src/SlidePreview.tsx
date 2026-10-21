import React from 'react';

interface SlideData {
  archetype: string;
  title: string;
  content: string;
}

interface SlidePreviewProps {
  slide: SlideData;
  theme?: 'light' | 'dark';
}

const SlidePreview: React.FC<SlidePreviewProps> = ({ slide, theme = 'light' }) => {
  const { archetype, title, content } = slide;
  
  // Parse content into points for layouts that need lists
  const points = content.split('\n').filter(p => p.trim().length > 0);
  const defaultTitle = title || '슬라이드 제목을 입력하세요';

  // Theme-aware colors (Phase 3)
  const isDark = theme === 'dark';
  const colors = {
    bg: isDark ? '#0f172a' : '#ffffff',
    textPrimary: isDark ? '#f1f5f9' : '#1e293b',
    textSecondary: isDark ? '#94a3b8' : '#64748b',
    accent: '#3b82f6',
    accentLight: isDark ? '#1e40af' : '#bfdbfe',
    dark: '#0f172a',
    cardBg: isDark ? '#1e293b' : '#f8fafc',
    cardBorder: isDark ? '#334155' : '#e2e8f0',
  };

  const renderLayout = () => {
    switch (archetype) {
      case 'Cover':
        return (
          <div style={{
            display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
            height: '100%', padding: '4rem', background: colors.dark, color: 'white', textAlign: 'center'
          }}>
            <div style={{ width: '80px', height: '8px', background: colors.accent, marginBottom: '2rem' }}></div>
            <h1 style={{ fontSize: '3.5rem', fontWeight: 800, marginBottom: '1.5rem', lineHeight: 1.2 }}>{defaultTitle}</h1>
            <p style={{ fontSize: '1.5rem', color: '#cbd5e1' }}>{points[0] || '부제목이나 설명을 입력하세요'}</p>
          </div>
        );

      case 'Closing':
        return (
          <div style={{
            display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
            height: '100%', background: colors.accent, color: 'white'
          }}>
            <h1 style={{ fontSize: '4rem', fontWeight: 800 }}>{defaultTitle}</h1>
            <p style={{ fontSize: '1.5rem', marginTop: '1rem', opacity: 0.9 }}>{points[0] || '감사합니다'}</p>
          </div>
        );

      case 'TitleBody':
        return (
          <div style={{ padding: '3rem 4rem', height: '100%', display: 'flex', flexDirection: 'column', background: colors.bg }}>
            <h2 style={{ fontSize: '2.5rem', color: colors.textPrimary, marginBottom: '2rem', borderBottom: `4px solid ${colors.accent}`, paddingBottom: '1rem', display: 'inline-block', alignSelf: 'flex-start' }}>
              {defaultTitle}
            </h2>
            <div style={{ flex: 1, fontSize: '1.4rem', color: colors.textSecondary, lineHeight: 1.8 }}>
              <ul style={{ paddingLeft: '2rem' }}>
                {points.length > 0 ? points.map((p, i) => <li key={i} style={{marginBottom: '1rem'}}>{p}</li>) : <li>내용을 줄바꿈으로 입력하세요...</li>}
              </ul>
            </div>
          </div>
        );

      case 'TwoColumn':
      case 'BeforeAfter':
        return (
          <div style={{ padding: '3rem 4rem', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: '2.5rem', color: colors.textPrimary, marginBottom: '2rem' }}>{defaultTitle}</h2>
            <div style={{ display: 'flex', flex: 1, gap: '2rem' }}>
              <div style={{ flex: 1, background: '#f8fafc', padding: '2rem', borderRadius: '8px', borderTop: `4px solid ${colors.textSecondary}` }}>
                <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: colors.textPrimary }}>{archetype === 'BeforeAfter' ? '이전 (Before)' : '열 1'}</h3>
                <p style={{ fontSize: '1.2rem', color: colors.textSecondary }}>{points[0] || '첫 번째 내용을 입력하세요'}</p>
              </div>
              <div style={{ flex: 1, background: '#eff6ff', padding: '2rem', borderRadius: '8px', borderTop: `4px solid ${colors.accent}` }}>
                <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: colors.textPrimary }}>{archetype === 'BeforeAfter' ? '이후 (After)' : '열 2'}</h3>
                <p style={{ fontSize: '1.2rem', color: colors.textSecondary }}>{points[1] || '두 번째 내용을 입력하세요'}</p>
              </div>
            </div>
          </div>
        );

      case 'ThreeColumn':
        return (
          <div style={{ padding: '3rem 4rem', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: '2.5rem', color: colors.textPrimary, marginBottom: '2rem', textAlign: 'center' }}>{defaultTitle}</h2>
            <div style={{ display: 'flex', flex: 1, gap: '1.5rem', alignItems: 'center' }}>
              {[0, 1, 2].map(i => (
                <div key={i} style={{ flex: 1, background: '#f8fafc', padding: '2rem 1.5rem', borderRadius: '8px', textAlign: 'center', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: colors.accentLight, margin: '0 auto 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.accent, fontWeight: 'bold', fontSize: '1.5rem' }}>{i + 1}</div>
                  <p style={{ fontSize: '1.1rem', color: colors.textSecondary }}>{points[i] || `특징 ${i + 1} 설명`}</p>
                </div>
              ))}
            </div>
          </div>
        );

      case 'StepFlow':
        return (
          <div style={{ padding: '3rem 4rem', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: '2.5rem', color: colors.textPrimary, marginBottom: '3rem' }}>{defaultTitle}</h2>
            <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'space-between', position: 'relative' }}>
              {/* Connecting Line */}
              <div style={{ position: 'absolute', top: '50%', left: '5%', right: '5%', height: '4px', background: colors.accentLight, zIndex: 0 }}></div>
              {[0, 1, 2, 3].map(i => (
                <div key={i} style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', width: '20%' }}>
                  <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: colors.accent, border: '4px solid white', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '1rem', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
                    {i + 1}
                  </div>
                  <p style={{ textAlign: 'center', fontSize: '1rem', color: colors.textPrimary, fontWeight: 500 }}>
                    {points[i] || `단계 ${i + 1}`}
                  </p>
                </div>
              ))}
            </div>
          </div>
        );

      case 'CoverWithImage':
      case 'TextAndImage':
        return (
          <div style={{ display: 'flex', height: '100%' }}>
            <div style={{ flex: 1, padding: '4rem', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <h2 style={{ fontSize: '3rem', color: colors.textPrimary, marginBottom: '1.5rem', fontWeight: 700 }}>{defaultTitle}</h2>
              <p style={{ fontSize: '1.4rem', color: colors.textSecondary, lineHeight: 1.6 }}>{points[0] || '오른쪽에 있는 이미지가 이 메시지를 보완합니다.'}</p>
            </div>
            <div style={{ flex: 1, background: '#cbd5e1', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '2rem' }}>
                📷 이미지 영역
              </div>
            </div>
          </div>
        );
      
      case 'Timeline':
        return (
          <div style={{ padding: '3rem 4rem', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: '2.5rem', color: colors.textPrimary, marginBottom: '2rem' }}>{defaultTitle}</h2>
            <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
              <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: '4px', background: colors.accentLight, zIndex: 0 }}></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', zIndex: 1 }}>
                {[0, 1, 2, 3].map(i => (
                  <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '22%' }}>
                    <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: colors.accent, border: '4px solid white', marginBottom: '1rem', boxShadow: '0 0 0 4px rgba(59,130,246,0.2)' }}></div>
                    <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: `1px solid ${colors.accentLight}`, textAlign: 'center', width: '100%' }}>
                      <strong style={{ display: 'block', color: colors.accent, marginBottom: '0.5rem' }}>{2024 + i}</strong>
                      <span style={{ fontSize: '0.9rem', color: colors.textSecondary }}>{points[i] || '이벤트 내용 입력'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 'SWOT':
        return (
          <div style={{ padding: '3rem 4rem', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: '2.5rem', color: colors.textPrimary, marginBottom: '2rem' }}>{defaultTitle}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', gap: '1rem', flex: 1 }}>
              {[
                { bg: '#eff6ff', color: '#3b82f6', title: 'Strength (강점)' },
                { bg: '#fef2f2', color: '#ef4444', title: 'Weakness (약점)' },
                { bg: '#f0fdf4', color: '#10b981', title: 'Opportunity (기회)' },
                { bg: '#fff7ed', color: '#f97316', title: 'Threat (위협)' }
              ].map((swot, i) => (
                <div key={i} style={{ background: swot.bg, padding: '2rem', borderRadius: '12px', borderLeft: `6px solid ${swot.color}` }}>
                  <h3 style={{ color: swot.color, fontSize: '1.5rem', marginBottom: '1rem' }}>{swot.title}</h3>
                  <p style={{ color: colors.textSecondary, fontSize: '1.1rem' }}>{points[i] || '관련 내용을 입력하세요.'}</p>
                </div>
              ))}
            </div>
          </div>
        );

      case 'KeyMetrics':
        return (
          <div style={{ padding: '3rem 4rem', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: '2.5rem', color: colors.textPrimary, marginBottom: '3rem', textAlign: 'center' }}>{defaultTitle}</h2>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '2rem', flex: 1, alignItems: 'center' }}>
              {[0, 1, 2].map(i => (
                <div key={i} style={{ flex: 1, background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '3rem 2rem', textAlign: 'center', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}>
                  <p style={{ fontSize: '1.2rem', color: colors.textSecondary, marginBottom: '1rem', fontWeight: 500 }}>{points[i*2] || '지표 항목명'}</p>
                  <h3 style={{ fontSize: '3.5rem', color: colors.accent, fontWeight: 800 }}>{points[i*2+1] || '000'}</h3>
                </div>
              ))}
            </div>
          </div>
        );

      case 'Table':
        return (
          <div style={{ padding: '3rem 4rem', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: '2.5rem', color: colors.textPrimary, marginBottom: '2rem' }}>{defaultTitle}</h2>
            <div style={{ flex: 1, background: 'white', borderRadius: '8px', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: colors.dark, color: 'white' }}>
                    <th style={{ padding: '1.5rem', textAlign: 'left', fontSize: '1.2rem' }}>항목</th>
                    <th style={{ padding: '1.5rem', textAlign: 'left', fontSize: '1.2rem' }}>설명</th>
                    <th style={{ padding: '1.5rem', textAlign: 'left', fontSize: '1.2rem' }}>비고</th>
                  </tr>
                </thead>
                <tbody>
                  {[0, 1, 2, 3].map(i => (
                    <tr key={i} style={{ borderBottom: '1px solid #e2e8f0', background: i % 2 === 0 ? '#f8fafc' : 'white' }}>
                      <td style={{ padding: '1.5rem', color: colors.textPrimary }}>{points[i*3] || `항목 ${i+1}`}</td>
                      <td style={{ padding: '1.5rem', color: colors.textSecondary }}>{points[i*3+1] || '상세 데이터'}</td>
                      <td style={{ padding: '1.5rem', color: colors.textSecondary }}>{points[i*3+2] || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );

      case 'TeamProfile':
        return (
          <div style={{ padding: '3rem 4rem', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: '2.5rem', color: colors.textPrimary, marginBottom: '2rem' }}>{defaultTitle}</h2>
            <div style={{ display: 'flex', gap: '2rem', flex: 1 }}>
              {[0, 1, 2].map(i => (
                <div key={i} style={{ flex: 1, background: '#f8fafc', borderRadius: '12px', padding: '2rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ width: '120px', height: '120px', borderRadius: '50%', background: '#cbd5e1', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem' }}>👤</div>
                  <h3 style={{ fontSize: '1.5rem', color: colors.textPrimary, marginBottom: '0.5rem' }}>{points[i*2] || '이름 / 직책'}</h3>
                  <p style={{ fontSize: '1rem', color: colors.textSecondary }}>{points[i*2+1] || '담당 업무나 소개가 들어가는 공간입니다.'}</p>
                </div>
              ))}
            </div>
          </div>
        );
      
      // Fallback for generic or complex data charts (Donut, Quadrant, PositioningMap, Chart)
      default:
        return (
          <div style={{ padding: '3rem 4rem', height: '100%', display: 'flex', flexDirection: 'column', background: colors.bg }}>
            <h2 style={{ fontSize: '2.5rem', color: colors.textPrimary, marginBottom: '2rem' }}>{defaultTitle}</h2>
            <div style={{ flex: 1, border: `2px dashed ${colors.cardBorder}`, borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: colors.cardBg }}>
              <div style={{ textAlign: 'center', color: colors.textSecondary }}>
                <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>📊</span>
                <h3 style={{ fontSize: '1.5rem' }}>{archetype} 시각화 영역</h3>
                <p style={{ marginTop: '0.5rem' }}>이곳에 데이터 차트가 렌더링됩니다.</p>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div style={{ width: '100%', height: '100%', background: colors.bg, position: 'relative', color: colors.textPrimary }}>
      {renderLayout()}
    </div>
  );
};

export default SlidePreview;
