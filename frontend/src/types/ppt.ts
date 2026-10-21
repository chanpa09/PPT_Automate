/**
 * PPT Automate - Frontend Type Definitions
 * 
 * These types are designed to closely match the backend JSON schema
 * while providing good TypeScript support for the editor.
 */

// ============================================
// Base Types
// ============================================

export type Archetype =
  | 'Cover'
  | 'CoverWithImage'
  | 'TitleBody'
  | 'TextAndImage'
  | 'Chart'
  | 'Closing'
  | 'TwoColumn'
  | 'ThreeColumn'
  | 'BeforeAfter'
  | 'StepFlow'
  | 'Donut'
  | 'Quadrant'
  | 'PositioningMap'
  | 'Timeline'
  | 'SWOT'
  | 'KeyMetrics'
  | 'Table'
  | 'TeamProfile';

// Simple content-based slide (used by most basic archetypes)
export interface BaseSlide {
  id: string;
  archetype: Archetype;
  title: string;
}

// ============================================
// Complex Archetype Data Structures
// ============================================

export interface Column {
  title: string;
  content: string[];
}

export interface Milestone {
  year: string;
  title: string;
  description?: string;
}

export interface SwotData {
  strength: { items: string[] };
  weakness: { items: string[] };
  opportunity: { items: string[] };
  threat: { items: string[] };
}

export interface Metric {
  title: string;
  value: string;
  description?: string;
}

export interface TableData {
  headers: string[];
  rows: string[][];
}

export interface TeamMember {
  name: string;
  role: string;
  description?: string;
}

export interface ChartSeries {
  name: string;
  values: number[];
}

export interface ChartData {
  type: string; // COLUMN, STACKED COLUMN, HORIZONTAL BAR, etc.
  categories: string[];
  series: ChartSeries[];
}

export interface Step {
  title: string;
  description?: string;
}

export interface DonutItem {
  title: string;
  description?: string;
}

export interface QuadrantCell {
  title: string;
  content: string[];
}

export interface PositioningPoint {
  label: string;
  x: number;   // -100 ~ 100
  y: number;   // -100 ~ 100
  is_us?: boolean;
}

// ============================================
// Full Slide Definitions (Discriminated Union)
// ============================================

export interface CoverSlide extends BaseSlide {
  archetype: 'Cover';
  subtitle?: string;
}

export interface CoverWithImageSlide extends BaseSlide {
  archetype: 'CoverWithImage';
  subtitle?: string;
  image_path?: string; // For now, user enters path manually
}

export interface TitleBodySlide extends BaseSlide {
  archetype: 'TitleBody';
  content: string[];
}

export interface TextAndImageSlide extends BaseSlide {
  archetype: 'TextAndImage';
  content?: string[];
  image_path?: string;
}

export interface ChartSlide extends BaseSlide {
  archetype: 'Chart';
  chart: ChartData;
}

export interface ClosingSlide extends BaseSlide {
  archetype: 'Closing';
  subtitle?: string;
}

export interface TwoColumnSlide extends BaseSlide {
  archetype: 'TwoColumn';
  columns: Column[];
}

export interface ThreeColumnSlide extends BaseSlide {
  archetype: 'ThreeColumn';
  columns: Column[];
}

export interface BeforeAfterSlide extends BaseSlide {
  archetype: 'BeforeAfter';
  before: { title: string; content: string[] };
  after: { title: string; content: string[] };
}

export interface StepFlowSlide extends BaseSlide {
  archetype: 'StepFlow';
  steps: Step[];
}

export interface DonutSlide extends BaseSlide {
  archetype: 'Donut';
  donut: {
    center_text?: string;
    items: DonutItem[];
  };
}

export interface QuadrantSlide extends BaseSlide {
  archetype: 'Quadrant';
  quadrant: {
    q1: QuadrantCell;
    q2: QuadrantCell;
    q3: QuadrantCell;
    q4: QuadrantCell;
  };
}

export interface PositioningMapSlide extends BaseSlide {
  archetype: 'PositioningMap';
  points: PositioningPoint[];
}

export interface TimelineSlide extends BaseSlide {
  archetype: 'Timeline';
  milestones: Milestone[];
}

export interface SwotSlide extends BaseSlide {
  archetype: 'SWOT';
  swot: SwotData;
}

export interface KeyMetricsSlide extends BaseSlide {
  archetype: 'KeyMetrics';
  metrics: Metric[];
}

export interface TableSlide extends BaseSlide {
  archetype: 'Table';
  table: TableData;
}

export interface TeamProfileSlide extends BaseSlide {
  archetype: 'TeamProfile';
  members: TeamMember[];
}

// ============================================
// Main Union Type
// ============================================

export type SlideData =
  | CoverSlide
  | CoverWithImageSlide
  | TitleBodySlide
  | TextAndImageSlide
  | ChartSlide
  | ClosingSlide
  | TwoColumnSlide
  | ThreeColumnSlide
  | BeforeAfterSlide
  | StepFlowSlide
  | DonutSlide
  | QuadrantSlide
  | PositioningMapSlide
  | TimelineSlide
  | SwotSlide
  | KeyMetricsSlide
  | TableSlide
  | TeamProfileSlide;

// ============================================
// Legacy / Simple Format (for backward compatibility during migration)
// ============================================

export interface LegacySlideData {
  id: string;
  archetype: string;
  title: string;
  content: string; // raw text that backend parses
}

// Type guard helpers (useful later)
export function isComplexArchetype(archetype: string): boolean {
  return [
    'Chart', 'TwoColumn', 'ThreeColumn', 'BeforeAfter', 'StepFlow',
    'Donut', 'Quadrant', 'PositioningMap', 'Timeline', 'SWOT',
    'KeyMetrics', 'Table', 'TeamProfile'
  ].includes(archetype);
}