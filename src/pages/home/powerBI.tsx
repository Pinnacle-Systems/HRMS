import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Box, Paper, Typography, IconButton, Tooltip, Chip, Button,
  TextField, Select, MenuItem, FormControl, Divider,
  Collapse, Switch, FormControlLabel, Slider,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TablePagination, CircularProgress,
  Dialog, DialogTitle, DialogContent, DialogActions,
  useTheme,
} from "@mui/material";
import {
  BarChart, ShowChart, PieChart, DonutLarge, ScatterPlot,
  TableChart, Speed, FilterAlt, Functions, Category, CalendarToday,
  ExpandMore, ExpandLess, Add, Delete, Save, PlayArrow,
  Close, Settings, Undo, Redo, Dashboard,
  Calculate, BubbleChart, Radar, GridOn,
  Refresh as RefreshIcon,
  DragIndicator as DragIndicatorIcon,
  Dashboard as DashboardIcon,
} from "@mui/icons-material";

// ============================================================================
// DnD Kit
// ============================================================================
import {
  DndContext, useDraggable, useDroppable,
  PointerSensor, useSensor, useSensors, closestCenter,
  type DragEndEvent,
  KeyboardSensor, DragOverlay,
} from "@dnd-kit/core";
import {
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

// ============================================================================
// ECharts
// ============================================================================
import * as echarts from "echarts";
import "echarts-gl";

// ============================================================================
// Real services
// ============================================================================
import { dashboardService } from "../../services/modules/dashboard";
import { useUI } from "../../context/Snackbar";
import type {
  BIDataset,
  BIDatasetSchema,
  BIQueryRequest,
  BIQueryResponse,
  CreateBIReportRequest,
  UpdateBIReportRequest,
} from "../../services/modules/dashboard";

// ============================================================================
// Types
// ============================================================================

interface BIField {
  id: string;
  name: string;
  type: "dimension" | "metric" | "date";
  dataType: string;
  aggregation?: string;
  description?: string;
}

interface FieldMapping {
  fieldId: string;
  aggregation?: string;
  role: "axis" | "value" | "legend" | "tooltip" | "filter" | "size" | "color";
}

interface VisualConfig {
  id: string;
  type: string;
  title: string;
  datasetId: string;
  fields: FieldMapping[];
  x: number;
  y: number;
  width: number;
  height: number;
  config: {
    showLegend?: boolean;
    showLabels?: boolean;
    colorScheme?: string;
    sortBy?: string;
    sortDirection?: "asc" | "desc";
    limit?: number;
    is3D?: boolean;
  };
  data?: BIQueryResponse;
  loading?: boolean;
  error?: string;
  _sig?: string;
  _reportId?: string;
}

interface ChartType {
  id: string;
  name: string;
  icon: React.ReactNode;
  category: "bar" | "line" | "pie" | "scatter" | "table" | "other";
  requiredFields: {
    axis?: number;
    value?: number;
    legend?: number;
  };
}

// ============================================================================
// Chart Types
// ============================================================================

const CHART_TYPES: ChartType[] = [
  { id: "bar", name: "Bar Chart", icon: <BarChart />, category: "bar", requiredFields: { axis: 1, value: 1 } },
  { id: "column", name: "Column Chart", icon: <BarChart sx={{ transform: "rotate(90deg)" }} />, category: "bar", requiredFields: { axis: 1, value: 1 } },
  { id: "stacked-bar", name: "Stacked Bar", icon: <BarChart />, category: "bar", requiredFields: { axis: 1, value: 1, legend: 1 } },
  { id: "grouped-bar", name: "Grouped Bar", icon: <BarChart />, category: "bar", requiredFields: { axis: 1, value: 1, legend: 1 } },
  { id: "line", name: "Line Chart", icon: <ShowChart />, category: "line", requiredFields: { axis: 1, value: 1 } },
  { id: "area", name: "Area Chart", icon: <ShowChart />, category: "line", requiredFields: { axis: 1, value: 1 } },
  { id: "pie", name: "Pie Chart", icon: <PieChart />, category: "pie", requiredFields: { axis: 1, value: 1 } },
  { id: "donut", name: "Donut Chart", icon: <DonutLarge />, category: "pie", requiredFields: { axis: 1, value: 1 } },
  { id: "scatter", name: "Scatter Plot", icon: <ScatterPlot />, category: "scatter", requiredFields: { axis: 1, value: 1 } },
  { id: "bubble", name: "Bubble Chart", icon: <BubbleChart />, category: "scatter", requiredFields: { axis: 1, value: 1 } },
  { id: "radar", name: "Radar Chart", icon: <Radar />, category: "other", requiredFields: { axis: 1, value: 1 } },
  { id: "heatmap", name: "Heatmap", icon: <GridOn />, category: "other", requiredFields: { axis: 1, value: 1, legend: 1 } },
  { id: "funnel", name: "Funnel Chart", icon: <FilterAlt />, category: "other", requiredFields: { axis: 1, value: 1 } },
  { id: "gauge", name: "Gauge", icon: <Speed />, category: "other", requiredFields: { value: 1 } },
  { id: "table", name: "Table", icon: <TableChart />, category: "table", requiredFields: { axis: 1 } },
  { id: "kpi", name: "KPI Card", icon: <Calculate />, category: "other", requiredFields: { value: 1 } },
  { id: "treemap", name: "Treemap", icon: <GridOn />, category: "other", requiredFields: { axis: 1, value: 1 } },
  { id: "sankey", name: "Sankey", icon: <ShowChart />, category: "other", requiredFields: { axis: 2, value: 1 } },
  { id: "sunburst", name: "Sunburst", icon: <PieChart />, category: "other", requiredFields: { axis: 2, value: 1 } },
];

const CHART_COLORS = [
  "#2563eb", "#10b981", "#f59e0b", "#ef4444",
  "#8b5cf6", "#06b6d4", "#ec4899", "#14b8a6",
  "#f97316", "#6366f1", "#84cc16", "#22d3ee",
];

// ============================================================================
// Utilities
// ============================================================================

const safeDisplayValue = (value: any): string => {
  if (value === null || value === undefined) return "-";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "object") {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return "[Complex Object]";
    }
  }
  return String(value);
};

const getRowColor = (index: number) => ({
  backgroundColor: index % 2 === 0 ? "transparent" : "rgba(0,0,0,0.02)",
});

// ============================================================================
// ECharts Option Builders
// ============================================================================

const getBarChartOption = (
  data: any[], xAxisCol: string, yAxisCols: string[],
  palette: string[], type: string, is3D: boolean
): echarts.EChartsOption => {
  const isStacked = type === "stacked-bar";
  const isGrouped = type === "grouped-bar";

  if (is3D) {
    const categories = data.map(item => item[xAxisCol]);
    const seriesData = yAxisCols.map((col, index) => ({
      name: col,
      type: "bar3D" as any,
      data: data.map((item, i) => ({ value: [i, item[col], 0] })),
      barWidth: 20,
      itemStyle: { color: palette[index % palette.length] },
      shading: "realistic" as any,
      realisticMaterial: { roughness: 0.3, metalness: 0.1 } as any,
    }));

    return {
      tooltip: { trigger: "axis" },
      legend: { data: yAxisCols, bottom: 0 },
      grid3D: {
        viewControl: { projection: "perspective", autoRotate: true, autoRotateSpeed: 10, distance: 200 },
        boxWidth: 100, boxHeight: 80, boxDepth: 80,
      },
      xAxis3D: { type: "category", data: categories },
      yAxis3D: { type: "value" },
      zAxis3D: { type: "value" },
      series: seriesData,
    };
  }

  return {
    tooltip: { trigger: "axis", backgroundColor: "rgba(255,255,255,0.95)", borderColor: "#e5e7eb", borderWidth: 1 },
    legend: { data: yAxisCols, bottom: 0, type: "scroll", textStyle: { fontSize: 11 } },
    grid: { left: "3%", right: "4%", bottom: "15%", top: "8%", containLabel: true },
    xAxis: {
      type: "category",
      data: data.map(item => item[xAxisCol]),
      axisLabel: { fontSize: 11, color: "#6b7280", rotate: data.length > 6 ? 45 : 0 },
      axisLine: { lineStyle: { color: "#e5e7eb" } },
    },
    yAxis: {
      type: "value",
      axisLabel: { fontSize: 11, color: "#6b7280" },
      splitLine: { lineStyle: { color: "#e5e7eb", type: "dashed" } },
    },
    series: yAxisCols.map((col, index) => ({
      name: col,
      type: "bar" as const,
      data: data.map(item => item[col]),
      itemStyle: { color: palette[index % palette.length], borderRadius: isStacked ? 0 : [4, 4, 0, 0] },
      stack: isStacked ? "total" : undefined,
      barGap: isGrouped ? "20%" : "30%",
    })),
  };
};

const getLineChartOption = (
  data: any[], xAxisCol: string, yAxisCols: string[],
  palette: string[], is3D: boolean
): echarts.EChartsOption => {
  if (is3D) {
    return {
      tooltip: { trigger: "axis" },
      legend: { data: yAxisCols, bottom: 0 },
      grid3D: {
        viewControl: { projection: "perspective", autoRotate: true, autoRotateSpeed: 10, distance: 200 },
        boxWidth: 100, boxHeight: 80, boxDepth: 80,
      },
      xAxis3D: { type: "category", data: data.map(item => item[xAxisCol]) },
      yAxis3D: { type: "value" },
      zAxis3D: { type: "value" },
      series: yAxisCols.map((col, index) => ({
        name: col,
        type: "line3D" as any,
        data: data.map((item, i) => [i, item[col], 0]),
        lineStyle: { width: 3, color: palette[index % palette.length] },
        itemStyle: { color: palette[index % palette.length] },
        shading: "realistic" as any,
      })),
    };
  }

  return {
    tooltip: { trigger: "axis", backgroundColor: "rgba(255,255,255,0.95)" },
    legend: { data: yAxisCols, bottom: 0, type: "scroll", textStyle: { fontSize: 11 } },
    grid: { left: "3%", right: "4%", bottom: "15%", top: "8%", containLabel: true },
    xAxis: {
      type: "category",
      data: data.map(item => item[xAxisCol]),
      axisLabel: { fontSize: 11, color: "#6b7280", rotate: data.length > 6 ? 45 : 0 },
      axisLine: { lineStyle: { color: "#e5e7eb" } },
    },
    yAxis: {
      type: "value",
      axisLabel: { fontSize: 11, color: "#6b7280" },
      splitLine: { lineStyle: { color: "#e5e7eb", type: "dashed" } },
    },
    series: yAxisCols.map((col, index) => ({
      name: col,
      type: "line" as const,
      data: data.map(item => item[col]),
      smooth: true,
      symbolSize: 6,
      lineStyle: { width: 2, color: palette[index % palette.length] },
      itemStyle: { color: palette[index % palette.length] },
    })),
  };
};

const getAreaChartOption = (
  data: any[], xAxisCol: string, yAxisCols: string[], palette: string[]
): echarts.EChartsOption => ({
  tooltip: { trigger: "axis", backgroundColor: "rgba(255,255,255,0.95)" },
  legend: { data: yAxisCols, bottom: 0, type: "scroll", textStyle: { fontSize: 11 } },
  grid: { left: "3%", right: "4%", bottom: "15%", top: "8%", containLabel: true },
  xAxis: {
    type: "category",
    data: data.map(item => item[xAxisCol]),
    axisLabel: { fontSize: 11, color: "#6b7280", rotate: data.length > 6 ? 45 : 0 },
    axisLine: { lineStyle: { color: "#e5e7eb" } },
  },
  yAxis: {
    type: "value",
    axisLabel: { fontSize: 11, color: "#6b7280" },
    splitLine: { lineStyle: { color: "#e5e7eb", type: "dashed" } },
  },
  series: yAxisCols.map((col, index) => ({
    name: col,
    type: "line" as const,
    data: data.map(item => item[col]),
    smooth: true,
    symbolSize: 4,
    lineStyle: { width: 2, color: palette[index % palette.length] },
    itemStyle: { color: palette[index % palette.length] },
    areaStyle: {
      color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
        { offset: 0, color: palette[index % palette.length] + "80" },
        { offset: 1, color: palette[index % palette.length] + "10" },
      ]),
    },
  })),
});

const getPieChartOption = (
  data: any[], labelDim: string, valueMetric: string,
  palette: string[], type: string
): echarts.EChartsOption => {
  const isDonut = type === "donut";
  const groupedData: Record<string, number> = {};

  data.forEach((row: any) => {
    const label = safeDisplayValue(row[labelDim]);
    const value = Number(row[valueMetric]) || 0;
    groupedData[label] = (groupedData[label] || 0) + value;
  });

  const pieData = Object.entries(groupedData)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  return {
    tooltip: {
      trigger: "item",
      formatter: (params: any) => `${params.name}<br/>Value: ${params.value}<br/>Percentage: ${params.percent}%`,
    },
    legend: { data: pieData.map(item => item.name), bottom: 0, type: "scroll", textStyle: { fontSize: 11 } },
    series: [{
      type: "pie" as const,
      radius: isDonut ? ["40%", "70%"] : ["0%", "70%"],
      center: ["50%", "45%"],
      data: pieData.map((item, index) => ({
        ...item,
        itemStyle: { color: palette[index % palette.length] },
      })),
      label: { show: true, formatter: "{b}\n({d}%)", fontSize: 11, color: "#6b7280" },
      labelLine: { length: 10, length2: 15 },
      emphasis: { scaleSize: 10, itemStyle: { shadowBlur: 10, shadowColor: "rgba(0,0,0,0.2)" } },
    }],
  };
};

const getScatterChartOption = (
  data: any[], xAxisCol: string, yAxisCols: string[],
  palette: string[], is3D: boolean
): echarts.EChartsOption => {
  if (is3D) {
    return {
      tooltip: { trigger: "item" },
      grid3D: {
        viewControl: { projection: "perspective", autoRotate: true, autoRotateSpeed: 10, distance: 200 },
        boxWidth: 100, boxHeight: 80, boxDepth: 80,
      },
      xAxis3D: { type: "value", name: xAxisCol },
      yAxis3D: { type: "value" },
      zAxis3D: { type: "value" },
      series: [{
        type: "scatter3D" as any,
        data: data.map(item => [item[xAxisCol], yAxisCols[0] ? item[yAxisCols[0]] : 0, 0]),
        itemStyle: { color: palette[0] },
        symbolSize: 12,
      }],
    };
  }

  return {
    tooltip: { trigger: "item" },
    grid: { left: "3%", right: "4%", bottom: "8%", top: "8%", containLabel: true },
    xAxis: {
      type: "value",
      name: xAxisCol,
      axisLabel: { fontSize: 11, color: "#6b7280" },
      splitLine: { lineStyle: { color: "#e5e7eb", type: "dashed" } },
    },
    yAxis: {
      type: "value",
      axisLabel: { fontSize: 11, color: "#6b7280" },
      splitLine: { lineStyle: { color: "#e5e7eb", type: "dashed" } },
    },
    series: yAxisCols.map((col, index) => ({
      name: col,
      type: "scatter" as const,
      data: data.map(item => ({ value: [item[xAxisCol], item[col]], name: item[xAxisCol] })),
      itemStyle: { color: palette[index % palette.length] },
      symbolSize: 10,
    })),
  };
};

const getRadarChartOption = (
  data: any[], xAxisCol: string, yAxisCols: string[], palette: string[]
): echarts.EChartsOption => ({
  tooltip: { trigger: "item" },
  legend: { data: yAxisCols, bottom: 0, type: "scroll", textStyle: { fontSize: 11 } },
  radar: {
    indicator: data.slice(0, 8).map(item => ({
      name: safeDisplayValue(item[xAxisCol]),
      max: Math.max(...data.map(d => Math.max(...yAxisCols.map(col => d[col] || 0)))),
    })),
    shape: "circle",
    axisName: { color: "#6b7280", fontSize: 11 },
    splitArea: { areaStyle: { color: ["rgba(37,99,235,0.02)"] } },
    axisLine: { lineStyle: { color: "#e5e7eb" } },
  },
  series: yAxisCols.map((col, index) => ({
    name: col,
    type: "radar" as const,
    data: [{ value: data.slice(0, 8).map(item => item[col] || 0), name: col }],
    itemStyle: { color: palette[index % palette.length] },
    areaStyle: { color: palette[index % palette.length] + "40" },
    lineStyle: { width: 2, color: palette[index % palette.length] },
  })),
});

const getFunnelChartOption = (
  data: any[], labelDim: string, valueMetric: string, palette: string[]
): echarts.EChartsOption => {
  const funnelData = data.map((item, index) => ({
    name: safeDisplayValue(item[labelDim]),
    value: Number(item[valueMetric]) || 0,
    itemStyle: { color: palette[index % palette.length] },
  }));

  return {
    tooltip: { trigger: "item", formatter: (params: any) => `${params.name}<br/>Value: ${params.value}` },
    legend: { data: funnelData.map(item => item.name), bottom: 0, type: "scroll", textStyle: { fontSize: 11 } },
    series: [{
      type: "funnel" as const,
      left: "10%", right: "10%", top: 20, bottom: 20,
      min: 0,
      max: Math.max(...funnelData.map(d => d.value)),
      sort: "descending",
      gap: 2,
      label: { show: true, position: "inside", fontSize: 11, color: "#ffffff" },
      itemStyle: { borderColor: "#ffffff", borderWidth: 1 },
      data: funnelData,
    }],
  };
};

const getGaugeOption = (
  data: any[], valueCol: string, palette: string[]
): echarts.EChartsOption => {
  const value = Number(data[0]?.[valueCol]) || 0;
  const maxValue = Math.max(...data.map(d => Number(d[valueCol]) || 0)) || 100;

  return {
    series: [{
      type: "gauge" as const,
      startAngle: 220,
      endAngle: -40,
      min: 0,
      max: maxValue,
      splitNumber: 5,
      progress: { show: true, width: 18, roundCap: true, itemStyle: { color: palette[0] } },
      pointer: { show: true, length: "60%", width: 6, itemStyle: { color: "#1f2937" } },
      axisLine: { lineStyle: { width: 18, color: [[0.3, "#ef4444"], [0.7, "#f59e0b"], [1, "#10b981"]] as [number, string][] } },
      axisTick: { distance: -10, length: 8, lineStyle: { color: "#6b7280", width: 1 } },
      splitLine: { distance: -10, length: 12, lineStyle: { color: "#1f2937", width: 2 } },
      axisLabel: { color: "#6b7280", fontSize: 11, distance: 10 },
      detail: { valueAnimation: true, formatter: "{value}", color: "#1f2937", fontSize: 24, fontWeight: 700, offsetCenter: [0, "40%"] },
      data: [{ value }],
    }],
  };
};

const getTreemapOption = (
  data: any[], hierarchy: string[], valueKey: string, palette: string[]
): echarts.EChartsOption => {
  const buildTree = (items: any[], depth: number = 0): any[] => {
    if (depth >= hierarchy.length) return [];
    const grouped = items.reduce((acc: any, item: any) => {
      const key = safeDisplayValue(item[hierarchy[depth]]);
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    }, {});
    return Object.entries(grouped).map(([name, children]: [string, any]) => ({
      name,
      value: children.reduce((sum: number, child: any) => sum + (Number(child[valueKey]) || 0), 0),
      children: buildTree(children, depth + 1),
    }));
  };

  return {
    tooltip: { trigger: "item", formatter: (params: any) => `${params.name}<br/>Value: ${params.value}` },
    series: [{
      type: "treemap" as const,
      data: buildTree(data),
      leafDepth: hierarchy.length,
      label: { show: true, fontSize: 11, color: "#1f2937" },
      itemStyle: { borderColor: "#ffffff", borderWidth: 2, gapWidth: 2 },
      color: palette,
      levels: hierarchy.map(() => ({ itemStyle: { borderColor: "#ffffff", borderWidth: 1, gapWidth: 1 } })),
    }],
  };
};

const getSankeyOption = (
  data: any[], sourceKey: string, targetKey: string, valueKey: string
): echarts.EChartsOption => {
  const nodes: any[] = [];
  const links: any[] = [];
  const nodeMap = new Map();

  data.forEach((row: any) => {
    const source = safeDisplayValue(row[sourceKey]);
    const target = safeDisplayValue(row[targetKey]);
    const value = Number(row[valueKey]) || 0;
    if (!nodeMap.has(source)) { nodeMap.set(source, true); nodes.push({ name: source }); }
    if (!nodeMap.has(target)) { nodeMap.set(target, true); nodes.push({ name: target }); }
    links.push({ source, target, value });
  });

  return {
    tooltip: { trigger: "item" },
    series: [{
      type: "sankey" as const,
      emphasis: { focus: "adjacency" },
      nodeAlign: "justify",
      nodeWidth: 20,
      nodeGap: 8,
      draggable: true,
      data: nodes,
      links,
      label: { fontSize: 11, color: "#1f2937" },
      lineStyle: { color: "gradient", curveness: 0.5, opacity: 0.4 },
    }],
  };
};

const getSunburstChartOption = (
  data: any[], hierarchy: string[], valueKey: string, palette: string[]
): echarts.EChartsOption => {
  const buildTree = (items: any[], depth: number = 0): any[] => {
    if (depth >= hierarchy.length) return [];
    const grouped = items.reduce((acc: any, item: any) => {
      const key = safeDisplayValue(item[hierarchy[depth]]);
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    }, {});
    return Object.entries(grouped).map(([name, children]: [string, any]) => ({
      name,
      value: children.reduce((sum: number, child: any) => sum + (Number(child[valueKey]) || 0), 0),
      children: buildTree(children, depth + 1),
    }));
  };

  return {
    tooltip: { trigger: "item", formatter: (params: any) => `${params.name}<br/>Value: ${params.value}` },
    series: [{
      type: "sunburst" as const,
      data: buildTree(data),
      radius: [0, "95%"],
      center: ["50%", "50%"],
      label: { rotate: "radial", fontSize: 11, color: "#1f2937" },
      itemStyle: { borderRadius: 4, borderColor: "#ffffff", borderWidth: 2 },
      levels: hierarchy.map((_, index) => ({
        r0: `${index * 20}%`,
        r: `${(index + 1) * 20}%`,
        itemStyle: { borderWidth: index === 0 ? 2 : 1 },
        label: { fontSize: index === 0 ? 12 : 10 },
      })),
      color: palette,
    }],
  };
};

const getHeatmapChartOption = (
  data: any[], xAxisCol: string, yAxisCol: string,
  valueCol: string, palette: string[]
): echarts.EChartsOption => {
  const xLabels = [...new Set(data.map(item => safeDisplayValue(item[xAxisCol])))];
  const yLabels = [...new Set(data.map(item => safeDisplayValue(item[yAxisCol])))];
  const heatmapData = data.map(item => [
    xLabels.indexOf(safeDisplayValue(item[xAxisCol])),
    yLabels.indexOf(safeDisplayValue(item[yAxisCol])),
    Number(item[valueCol]) || 0,
  ]);

  return {
    tooltip: {
      trigger: "item",
      formatter: (params: any) => `${xLabels[params.data[0]]} → ${yLabels[params.data[1]]}<br/>Value: ${params.data[2]}`,
    },
    grid: { left: "3%", right: "4%", bottom: "15%", top: "8%", containLabel: true },
    xAxis: { type: "category", data: xLabels, axisLabel: { fontSize: 11, color: "#6b7280" }, splitArea: { show: true } },
    yAxis: { type: "category", data: yLabels, axisLabel: { fontSize: 11, color: "#6b7280" }, splitArea: { show: true } },
    visualMap: {
      min: Math.min(...heatmapData.map(d => d[2])),
      max: Math.max(...heatmapData.map(d => d[2])),
      calculable: true,
      orient: "horizontal",
      left: "center",
      bottom: 0,
      inRange: { color: ["#f3f4f6", ...palette] },
    },
    series: [{ type: "heatmap" as const, data: heatmapData, label: { show: true, fontSize: 10, color: "#1f2937" } }],
  };
};

// ============================================================================
// ECharts Renderer
// ============================================================================

interface EChartsRendererProps {
  data: any;
  type: string;
  config?: any;
  is3D?: boolean;
}

const EChartsRenderer: React.FC<EChartsRendererProps> = ({ data, type, config, is3D = false }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);
  const theme = useTheme();

  const rows = data?.data || [];
  const columns = data?.columns || [];
  const palette = data?.meta?.palette || CHART_COLORS;

  useEffect(() => {
    if (!chartRef.current) return;

    chartInstance.current = echarts.init(chartRef.current, null, {
      renderer: "canvas",
      width: chartRef.current.clientWidth,
      height: chartRef.current.clientHeight,
    });

    const resizeObserver = new ResizeObserver(() => {
      chartInstance.current?.resize();
    });
    resizeObserver.observe(chartRef.current);

    return () => {
      resizeObserver.disconnect();
      chartInstance.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (!chartInstance.current || rows.length === 0) return;

    const typeLower = type?.toLowerCase() || "";
    const numericColumns = columns.filter((col: any) =>
      ["int", "float", "double", "decimal", "number"].includes(col.type)
    );
    const stringColumns = columns.filter((col: any) =>
      ["string", "text", "varchar"].includes(col.type)
    );

    const xAxisCol = config?.xAxis || stringColumns[0]?.id || columns[0]?.id;
    const yAxisCols = config?.yAxis && Array.isArray(config.yAxis) && config.yAxis.length > 0
      ? config.yAxis
      : numericColumns.slice(0, 2).map((c: any) => c.id);
    const labelDim = config?.labelDim || stringColumns[0]?.id || columns[0]?.id;
    const valueMetric = config?.valueMetric || numericColumns[0]?.id || columns[1]?.id;
    const hierarchy = config?.hierarchy || [stringColumns[0]?.id, stringColumns[1]?.id].filter(Boolean);
    const sourceKey = config?.source || stringColumns[0]?.id;
    const targetKey = config?.target || stringColumns[1]?.id;
    const yAxisCol = config?.yAxis?.[0] || yAxisCols[0] || stringColumns[1]?.id || columns[1]?.id;

    const chartData = rows.map((row: any) => {
      const obj: any = { ...row };
      yAxisCols.forEach((col: string) => {
        if (obj[col] !== undefined && obj[col] !== null) obj[col] = Number(obj[col]);
      });
      return obj;
    });

    let option: echarts.EChartsOption = {};
    const supports3D = ["bar", "column", "line", "scatter"].includes(typeLower);
    const use3D = is3D && supports3D;

    switch (typeLower) {
      case "bar": case "column": case "stacked-bar": case "grouped-bar":
        option = getBarChartOption(chartData, xAxisCol, yAxisCols, palette, typeLower, use3D);
        break;
      case "line":
        option = getLineChartOption(chartData, xAxisCol, yAxisCols, palette, use3D);
        break;
      case "area":
        option = getAreaChartOption(chartData, xAxisCol, yAxisCols, palette);
        break;
      case "pie": case "donut":
        option = getPieChartOption(chartData, labelDim, valueMetric, palette, typeLower);
        break;
      case "scatter": case "bubble":
        option = getScatterChartOption(chartData, xAxisCol, yAxisCols, palette, use3D);
        break;
      case "radar":
        option = getRadarChartOption(chartData, xAxisCol, yAxisCols, palette);
        break;
      case "treemap":
        option = getTreemapOption(chartData, hierarchy, valueMetric, palette);
        break;
      case "gauge": case "kpi":
        option = getGaugeOption(chartData, valueMetric, palette);
        break;
      case "funnel":
        option = getFunnelChartOption(chartData, labelDim, valueMetric, palette);
        break;
      case "heatmap":
        option = getHeatmapChartOption(chartData, xAxisCol, yAxisCol, valueMetric, palette);
        break;
      case "sankey":
        option = getSankeyOption(chartData, sourceKey, targetKey, valueMetric);
        break;
      case "sunburst":
        option = getSunburstChartOption(chartData, hierarchy, valueMetric, palette);
        break;
      default:
        option = {
          title: { text: "Unsupported chart type", left: "center", top: "center", textStyle: { color: "#6b7280", fontSize: 14 } },
        };
        break;
    }

    option = {
      ...option,
      backgroundColor: "transparent",
      textStyle: { color: theme.palette.text.primary },
    };

    chartInstance.current.clear();
    chartInstance.current.setOption(option, true);
    chartInstance.current.resize();
  }, [data, type, config, is3D, theme, rows, columns]);

  if (rows.length === 0) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", p: 2 }}>
        <Typography color="textSecondary" variant="body2">No data available</Typography>
      </Box>
    );
  }

  return <div ref={chartRef} style={{ width: "100%", height: "100%", minHeight: 200 }} />;
};

// ============================================================================
// Table Widget
// ============================================================================

const TableWidget: React.FC<{ data: any }> = ({ data }) => {
  const theme = useTheme();
  const rows = data?.data || [];
  const [localPage, setLocalPage] = useState(0);
  const [localRowsPerPage, setLocalRowsPerPage] = useState(5);

  if (rows.length === 0) {
    return <Typography color="textSecondary" variant="body2">No data available</Typography>;
  }

  const columns = Object.keys(rows[0]).filter(key => !key.startsWith("_") && key !== "meta");
  const paginatedRows = rows.slice(localPage * localRowsPerPage, localPage * localRowsPerPage + localRowsPerPage);

  return (
    <Box>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: theme.palette.grey[50] }}>
              {columns.map(col => (
                <TableCell key={col} sx={{ fontWeight: 600, fontSize: 11 }}>
                  {col.replace(/([A-Z])/g, " $1").replace(/^./, str => str.toUpperCase())}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {paginatedRows.map((row: any, idx: number) => (
              <TableRow key={idx} hover sx={getRowColor(idx)}>
                {columns.map(col => (
                  <TableCell key={col} sx={{ fontSize: 11, py: 0.5 }}>
                    {safeDisplayValue(row[col])}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {rows.length > localRowsPerPage && (
        <TablePagination
          component="div"
          count={rows.length}
          page={localPage}
          onPageChange={(_, newPage) => setLocalPage(newPage)}
          rowsPerPage={localRowsPerPage}
          onRowsPerPageChange={e => {
            setLocalRowsPerPage(parseInt(e.target.value, 10));
            setLocalPage(0);
          }}
          rowsPerPageOptions={[5, 10, 25]}
          sx={{ fontSize: 11 }}
        />
      )}
    </Box>
  );
};

// ============================================================================
// KPI Widget
// ============================================================================

const KPIWidget: React.FC<{ data: any; title: string }> = ({ data, title }) => {
  const theme = useTheme();
  const rows = data?.data || [];
  if (rows.length === 0) {
    return <Typography color="textSecondary" variant="body2">No KPI data</Typography>;
  }

  const firstRow = rows[0] || {};
  const numericKeys = Object.keys(firstRow).filter(key =>
    !isNaN(parseFloat(firstRow[key])) && typeof firstRow[key] === "number"
  );

  if (numericKeys.length === 0) {
    return <Typography color="textSecondary" variant="body2">No numeric data</Typography>;
  }

  const value = firstRow[numericKeys[0]];
  const label = numericKeys[0].replace(/([A-Z])/g, " $1").replace(/^./, str => str.toUpperCase());

  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", p: 2 }}>
      <Typography variant="h3" sx={{ fontWeight: 700, color: theme.palette.primary.main, fontSize: "clamp(1.5rem, 4vw, 3rem)" }}>
        {safeDisplayValue(value)}
      </Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>{label}</Typography>
      <Typography variant="caption" color="textSecondary" sx={{ mt: 0.5 }}>{title}</Typography>
    </Box>
  );
};

// ============================================================================
// Draggable Field
// ============================================================================

interface DraggableFieldProps {
  field: BIField;
  onAdd: (field: BIField) => void;
}

function DraggableField({ field, onAdd }: DraggableFieldProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `field-${field.id}`,
    data: { field },
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.5 : 1,
    cursor: "grab",
  };

  const getIcon = () => {
    if (field.type === "metric") return <Functions fontSize="small" className="!text-blue-500 !w-4 !h-4" />;
    if (field.type === "date") return <CalendarToday fontSize="small" className="!text-orange-500 !w-4 !h-4" />;
    return <Category fontSize="small" className="!text-green-500 !w-4 !h-4" />;
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-blue-50 dark:hover:bg-blue-100/20 cursor-grab active:cursor-grabbing group transition-colors"
      onDoubleClick={() => onAdd(field)}
    >
      {getIcon()}
      <span className="text-xs text-gray-700 flex-1 truncate">{field.name}</span>
      {field.aggregation && (
        <Chip label={field.aggregation.toUpperCase()} size="small" className="bg-gray-200 text-gray-500" sx={{ height: 16, fontSize: "9px" }} />
      )}
      <IconButton
        size="small"
        className="opacity-0 group-hover:opacity-100 !p-0.5"
        onClick={e => { e.stopPropagation(); onAdd(field); }}
      >
        <Add fontSize="small" className="!w-3 !h-3 text-blue-500" />
      </IconButton>
    </div>
  );
}

// ============================================================================
// Field Well
// ============================================================================

interface FieldWellProps {
  id: string;
  label: string;
  fields: FieldMapping[];
  onRemove: (fieldId: string) => void;
  onDrop: (wellId: string, field: BIField) => void;
  acceptedTypes?: ("dimension" | "metric" | "date")[];
}

function FieldWell({ id, label, fields, onRemove }: FieldWellProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={`border border-dashed rounded p-2 min-h-[60px] transition-colors ${isOver ? "border-blue-500 bg-blue-50" : "border-gray-300 bg-gray-50"
        }`}
    >
      <Typography variant="caption" className="text-gray-500 text-[10px] uppercase tracking-wide">
        {label}
      </Typography>
      <div className="mt-1 space-y-1">
        {fields.map(f => (
          <div key={f.fieldId} className="flex items-center gap-1 bg-white rounded px-2 py-1 border border-gray-200 text-xs">
            <span className="flex-1 truncate text-gray-800">{f.fieldId}</span>
            {f.aggregation && (
              <Chip label={f.aggregation.toUpperCase()} size="small" sx={{ height: 16, fontSize: "9px" }} />
            )}
            <IconButton size="small" onClick={() => onRemove(f.fieldId)} className="!p-0.5">
              <Close fontSize="small" className="!w-3 !h-3 text-gray-800" />
            </IconButton>
          </div>
        ))}
        {fields.length === 0 && (
          <Typography variant="caption" className="text-gray-400 text-[10px]">Drag fields here</Typography>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Canvas Visual
// ============================================================================

interface CanvasVisualProps {
  visual: VisualConfig;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onResize: (width: number, height: number) => void;
  onMove: (x: number, y: number) => void;
  onEdit: () => void;
}

function CanvasVisual({ visual, isSelected, onSelect, onDelete, onEdit }: CanvasVisualProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `visual-${visual.id}`,
    data: { visual, isVisual: true },
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.7 : 1,
    left: visual.x,
    top: visual.y,
    width: visual.width,
    height: visual.height,
    zIndex: isSelected ? 10 : 1,
  };

  const renderContent = () => {
    if (visual.loading) {
      return (
        <div className="flex items-center justify-center h-full">
          <CircularProgress size={24} />
        </div>
      );
    }

    if (visual.error) {
      return (
        <div className="flex flex-col items-center justify-center h-full p-4 text-center">
          <Typography variant="caption" className="text-red-500">{visual.error}</Typography>
        </div>
      );
    }

    if (!visual.data) {
      return (
        <div className="flex flex-col items-center justify-center h-full p-4 text-center">
          <DashboardIcon sx={{ fontSize: 32, color: "#d1d5db", mb: 1 }} />
          <Typography variant="caption" className="text-gray-400">Drop fields to configure</Typography>
        </div>
      );
    }

    if (visual.type === "table") {
      return <TableWidget data={visual.data} />;
    }

    if (visual.type === "kpi") {
      return <KPIWidget data={visual.data} title={visual.title} />;
    }

    return (
      <EChartsRenderer
        data={visual.data}
        type={visual.type}
        config={{
          xAxis: visual.fields.find(f => f.role === "axis")?.fieldId,
          yAxis: visual.fields.filter(f => f.role === "value").map(f => f.fieldId),
          labelDim: visual.fields.find(f => f.role === "axis")?.fieldId,
          valueMetric: visual.fields.find(f => f.role === "value")?.fieldId,
        }}
        is3D={visual.config.is3D}
      />
    );
  };

  return (
    <div
      ref={setNodeRef}
      className={`absolute bg-white rounded-lg border-2 transition-all group shadow-sm ${isSelected ? "border-blue-500 shadow-lg" : "border-gray-200 hover:border-gray-300"
        }`}
      style={style}
      onClick={onSelect}
    >
      <div
        className="flex items-center justify-between px-2 py-1 border-b border-gray-200 cursor-move bg-gray-50 rounded-t-lg"
        {...listeners}
        {...attributes}
      >
        <div className="flex items-center gap-1">
          <DragIndicatorIcon className="!w-3 !h-3 text-gray-400" />
          <Typography variant="caption" className="font-medium text-gray-700 truncate">
            {visual.title}
          </Typography>
        </div>
        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
          <IconButton size="small" className="!p-0.5" onClick={e => { e.stopPropagation(); onEdit(); }}>
            <Settings fontSize="small" className="!w-3 !h-3 text-gray-800" />
          </IconButton>
          <IconButton size="small" className="!p-0.5" onClick={e => { e.stopPropagation(); onDelete(); }}>
            <Delete fontSize="small" className="!w-3 !h-3 !text-red-500" />
          </IconButton>
        </div>
      </div>
      <div className="w-full" style={{ height: visual.height - 32 }}>
        {renderContent()}
      </div>
    </div>
  );
}

// ============================================================================
// Field Panel
// ============================================================================

interface FieldPanelProps {
  datasets: BIDataset[];
  selectedDataset: string;
  onDatasetChange: (id: string) => void;
  schema: BIDatasetSchema | null;
  onAddField: (field: BIField) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

function FieldPanel({ datasets, selectedDataset, onDatasetChange, schema, onAddField, searchQuery, onSearchChange }: FieldPanelProps) {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    dimensions: true,
    metrics: true,
    dates: true,
  });

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const dimensions: BIField[] = (schema?.dimensions || [])
    .filter((d: any) => d.id.toLowerCase().includes(searchQuery.toLowerCase()))
    .map((d: any) => ({
      id: d.id, name: d.label || d.id,
      type: "dimension", dataType: d.type, description: d.label,
    }));

  const metrics: BIField[] = (schema?.metrics || [])
    .filter((m: any) => m.id.toLowerCase().includes(searchQuery.toLowerCase()))
    .map((m: any) => ({
      id: m.id, name: m.label || m.id,
      type: "metric", dataType: m.type, aggregation: m.aggregation,
    }));

  const dateFields: BIField[] = (schema?.dateFields || [])
    .filter((d: any) => d.id.toLowerCase().includes(searchQuery.toLowerCase()))
    .map((d: any) => ({
      id: d.id, name: d.label || d.id, type: "date", dataType: d.type,
    }));

  return (
    <div className="h-full flex flex-col">
      <div className="p-2 border-b border-gray-200">
        <FormControl fullWidth size="small">
          <Select
            value={selectedDataset}
            onChange={e => onDatasetChange(e.target.value)}
            className="!text-xs"
          >
            {datasets.map(ds => (
              <MenuItem key={ds.datasetId} value={ds.datasetId}>
                <div className="text-xs">{ds.title || ds.datasetId}</div>
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </div>

      <div className="p-2 border-b border-gray-200">
        <TextField
          fullWidth size="small" placeholder="Search fields..."
          value={searchQuery} onChange={e => onSearchChange(e.target.value)}
          className="!text-xs"
        />
      </div>

      <div className="flex-1 overflow-auto">
        {/* Dimensions */}
        <div className="border-b border-gray-200">
          <div
            className="flex items-center gap-1 px-2 py-1.5 cursor-pointer hover:bg-gray-50"
            onClick={() => toggleSection("dimensions")}
          >
            {expandedSections.dimensions
              ? <ExpandLess fontSize="small" className="!w-4 !h-4 text-gray-800" />
              : <ExpandMore fontSize="small" className="!w-4 !h-4 text-gray-800" />}
            <Typography variant="caption" className="font-semibold text-gray-600">
              Dimensions ({dimensions.length})
            </Typography>
          </div>
          <Collapse in={expandedSections.dimensions}>
            {dimensions.map(field => <DraggableField key={field.id} field={field} onAdd={onAddField} />)}
            {dimensions.length === 0 && <div className="px-4 py-2 text-[10px] text-gray-400">No dimensions found</div>}
          </Collapse>
        </div>

        {/* Metrics */}
        <div className="border-b border-gray-200">
          <div
            className="flex items-center gap-1 px-2 py-1.5 cursor-pointer hover:bg-gray-50"
            onClick={() => toggleSection("metrics")}
          >
            {expandedSections.metrics
              ? <ExpandLess fontSize="small" className="!w-4 !h-4 text-gray-800" />
              : <ExpandMore fontSize="small" className="!w-4 !h-4 text-gray-800" />}
            <Typography variant="caption" className="font-semibold text-gray-600">
              Metrics ({metrics.length})
            </Typography>
          </div>
          <Collapse in={expandedSections.metrics}>
            {metrics.map(field => <DraggableField key={field.id} field={field} onAdd={onAddField} />)}
            {metrics.length === 0 && <div className="px-4 py-2 text-[10px] text-gray-400">No metrics found</div>}
          </Collapse>
        </div>

        {/* Dates */}
        <div className="border-b border-gray-200">
          <div
            className="flex items-center gap-1 px-2 py-1.5 cursor-pointer hover:bg-gray-50"
            onClick={() => toggleSection("dates")}
          >
            {expandedSections.dates
              ? <ExpandLess fontSize="small" className="!w-4 !h-4 text-gray-800" />
              : <ExpandMore fontSize="small" className="!w-4 !h-4 text-gray-800" />}
            <Typography variant="caption" className="font-semibold text-gray-600">
              Date Fields ({dateFields.length})
            </Typography>
          </div>
          <Collapse in={expandedSections.dates}>
            {dateFields.map(field => <DraggableField key={field.id} field={field} onAdd={onAddField} />)}
            {dateFields.length === 0 && <div className="px-4 py-2 text-[10px] text-gray-400">No date fields found</div>}
          </Collapse>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Visualization Panel
// ============================================================================

interface VisualizationPanelProps {
  selectedVisual: VisualConfig | null;
  onUpdateVisual: (updates: Partial<VisualConfig>) => void;
  onFieldDrop: (wellId: string, field: BIField) => void;
  onRemoveField: (wellId: string) => void;
}

function VisualizationPanel({ selectedVisual, onUpdateVisual, onFieldDrop, onRemoveField }: VisualizationPanelProps) {
  if (!selectedVisual) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-4 text-center">
        <Dashboard sx={{ fontSize: 48, color: "#d1d5db", mb: 2 }} />
        <Typography variant="body2" className="text-gray-400">Select a visual to configure</Typography>
        <Typography variant="caption" className="text-gray-300 mt-1">
          Or drag fields from the left panel onto the canvas
        </Typography>
      </div>
    );
  }

  const axisFields = selectedVisual.fields.filter(f => f.role === "axis");
  const valueFields = selectedVisual.fields.filter(f => f.role === "value");
  const legendFields = selectedVisual.fields.filter(f => f.role === "legend");

  return (
    <div className="h-full flex flex-col overflow-auto">
      {/* Chart Type */}
      <div className="p-2 border-b border-gray-200">
        <Typography variant="caption" className="font-semibold text-gray-600 mb-1 block">Visual Type</Typography>
        <div className="grid grid-cols-6 gap-1">
          {CHART_TYPES.slice(0, 12).map(ct => (
            <Tooltip key={ct.id} title={ct.name}>
              <IconButton
                size="small"
                className={`!rounded ${selectedVisual.type === ct.id ? "!bg-blue-100 !text-blue-600" : "!text-gray-500"}`}
                onClick={() => onUpdateVisual({ type: ct.id })}
              >
                <span className="!w-4 !h-4 flex items-center justify-center">{ct.icon}</span>
              </IconButton>
            </Tooltip>
          ))}
        </div>
      </div>

      {/* Field Wells */}
      <div className="p-2 space-y-2 border-b border-gray-200">
        <Typography variant="caption" className="font-semibold text-gray-600 block">Fields</Typography>

        {selectedVisual.type !== "kpi" && selectedVisual.type !== "gauge" && (
          <FieldWell
            id="well-axis"
            label={selectedVisual.type === "pie" || selectedVisual.type === "donut" ? "Category" : "Axis"}
            fields={axisFields}
            onRemove={fieldId => onRemoveField("axis")}
            onDrop={onFieldDrop}
          />
        )}

        <FieldWell
          id="well-value"
          label="Values"
          fields={valueFields}
          onRemove={fieldId => onRemoveField("value")}
          onDrop={onFieldDrop}
        />

        {["bar", "column", "line", "area", "stacked-bar", "grouped-bar", "scatter"].includes(selectedVisual.type) && (
          <FieldWell
            id="well-legend"
            label="Legend / Series"
            fields={legendFields}
            onRemove={fieldId => onRemoveField("legend")}
            onDrop={onFieldDrop}
          />
        )}
      </div>

      {/* Properties */}
      <div className="p-2 space-y-4">
        <Typography variant="caption" className="font-semibold text-gray-600 block">Properties</Typography>

        <TextField
          fullWidth size="small" label="Title"
          value={selectedVisual.title}
          onChange={e => onUpdateVisual({ title: e.target.value })}
          className="!text-xs"
        />

        <FormControlLabel
          control={
            <Switch
              checked={selectedVisual.config.is3D || false}
              onChange={e => onUpdateVisual({ config: { ...selectedVisual.config, is3D: e.target.checked } })}
              size="small"
            />
          }
          label={<Typography variant="caption" className="text-gray-800">3D View</Typography>}
        />

        {["bar", "column", "line", "area", "pie", "donut", "scatter"].includes(selectedVisual.type) && (
          <FormControlLabel
            control={
              <Switch
                checked={selectedVisual.config.showLegend !== false}
                onChange={e => onUpdateVisual({ config: { ...selectedVisual.config, showLegend: e.target.checked } })}
                size="small"
              />
            }
            label={<Typography variant="caption" className="text-gray-800">Show Legend</Typography>}
          />
        )}

        {["bar", "column", "pie", "donut"].includes(selectedVisual.type) && (
          <FormControlLabel
            control={
              <Switch
                checked={selectedVisual.config.showLabels !== false}
                onChange={e => onUpdateVisual({ config: { ...selectedVisual.config, showLabels: e.target.checked } })}
                size="small"
              />
            }
            label={<Typography variant="caption" className="text-gray-800">Show Labels</Typography>}
          />
        )}

        <div>
          <Typography variant="caption" className="text-gray-600">Data Limit</Typography>
          <Slider
            value={selectedVisual.config.limit || 100}
            onChange={(_, value) => onUpdateVisual({ config: { ...selectedVisual.config, limit: value as number } })}
            min={10} max={1000} step={10} size="small" valueLabelDisplay="auto"
          />
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Canvas Drop Zone
// ============================================================================

interface CanvasDropZoneProps {
  visuals: VisualConfig[];
  selectedVisualId: string | null;
  onSelectVisual: (id: string | null) => void;
  onDeleteVisual: (id: string) => void;
  onUpdateVisual: (id: string, updates: Partial<VisualConfig>) => void;
  isDragOver: boolean;
}

function CanvasDropZone({
  visuals, selectedVisualId, onSelectVisual, onDeleteVisual, onUpdateVisual, isDragOver,
}: CanvasDropZoneProps) {
  const { setNodeRef } = useDroppable({ id: "canvas" });

  return (
    <div
      ref={setNodeRef}
      className={`relative min-h-[600px] w-full transition-colors ${isDragOver ? "bg-blue-50/50 ring-2 ring-blue-300 ring-inset" : ""
        }`}
      onClick={e => { if (e.target === e.currentTarget) onSelectVisual(null); }}
    >
      {visuals.map(visual => (
        <CanvasVisual
          key={visual.id}
          visual={visual}
          isSelected={selectedVisualId === visual.id}
          onSelect={() => onSelectVisual(visual.id)}
          onDelete={() => onDeleteVisual(visual.id)}
          onResize={(w, h) => onUpdateVisual(visual.id, { width: w, height: h })}
          onMove={(x, y) => onUpdateVisual(visual.id, { x, y })}
          onEdit={() => onSelectVisual(visual.id)}
        />
      ))}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export default function PowerBIWorkspace() {
  const { showSnackbar, showSpinner, hideSpinner } = useUI();

  // Data
  const [datasets, setDatasets] = useState<BIDataset[]>([]);
  const [selectedDataset, setSelectedDataset] = useState("");
  const [schema, setSchema] = useState<BIDatasetSchema | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Visuals
  const [visuals, setVisuals] = useState<VisualConfig[]>([]);
  const [selectedVisualId, setSelectedVisualId] = useState<string | null>(null);
  const [dragOverCanvas, setDragOverCanvas] = useState(false);
  const [activeDragField, setActiveDragField] = useState<BIField | null>(null);

  // History
  const [undoStack, setUndoStack] = useState<VisualConfig[][]>([]);
  const [redoStack, setRedoStack] = useState<VisualConfig[][]>([]);

  // Save
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [reportName, setReportName] = useState("");
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const CANVAS_PAGE_KEY = "canvas";

  const visualToWidgetPreference = (v: VisualConfig) => ({
    widgetId: `canvas-${v.id}`,
    visible: true,
    position: v.y, // preserve vertical order
    size: v.width >= 500 ? "large" : "medium",
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const selectedVisual = visuals.find(v => v.id === selectedVisualId) || null;

  // ------------------------------------------------------------------
  // Load datasets + schema
  // ------------------------------------------------------------------

  const loadDatasets = useCallback(async () => {
    try {
      const res: any = await dashboardService.listBIDatasets();
      const data = res?.data ?? [];
      setDatasets(Array.isArray(data) ? data : []);
      if (data.length && !selectedDataset) setSelectedDataset(data[0].datasetId);
    } catch (e: any) {
      showSnackbar(e?.message || "Failed to load datasets", "error");
    }
  }, [selectedDataset, showSnackbar]);

  const loadSchema = useCallback(async (datasetId: string) => {
    try {
      const res: any = await dashboardService.getBIDatasetSchema(datasetId);
      setSchema(res?.data ?? null);
    } catch (e: any) {
      showSnackbar(e?.message || "Failed to load schema", "error");
    }
  }, [showSnackbar]);

  useEffect(() => { void loadDatasets(); }, [loadDatasets]);
  useEffect(() => { if (selectedDataset) void loadSchema(selectedDataset); }, [selectedDataset, loadSchema]);

  // ------------------------------------------------------------------
  // Visual updates
  // ------------------------------------------------------------------

  const updateVisual = useCallback(
    (id: string, updates: Partial<VisualConfig>) => {
      setVisuals(prev => prev.map(v => (v.id === id ? { ...v, ...updates } : v)));
    },
    []
  );

  const saveState = useCallback(() => {
    setUndoStack(prev => [...prev.slice(-20), visuals]);
    setRedoStack([]);
  }, [visuals]);

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setRedoStack(prev => [...prev, visuals]);
    setVisuals(previous);
    setUndoStack(prev => prev.slice(0, -1));
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack(prev => [...prev, visuals]);
    setVisuals(next);
    setRedoStack(prev => prev.slice(0, -1));
  };

  // ------------------------------------------------------------------
  // Real query execution
  // ------------------------------------------------------------------

  const buildQueryForVisual = useCallback((visual: VisualConfig): BIQueryRequest => {
    const dims = visual.fields
      .filter(f => f.role === "axis" || f.role === "legend")
      .map(f => f.fieldId);
    const mets = visual.fields
      .filter(f => f.role === "value")
      .map(f => f.fieldId);

    const q: BIQueryRequest = {
      dimensions: dims,
      metrics: mets,
      limit: visual.config.limit ?? 100,
      includeTotals: true,
    };

    if (visual.config.sortBy) {
      q.sort = [{ field: visual.config.sortBy, direction: visual.config.sortDirection ?? "desc" }];
    }
    return q;
  }, []);

  const runQueryForVisual = useCallback(
    async (visualId: string) => {
      const visual = visuals.find(v => v.id === visualId);
      if (!visual) return;

      const ds = visual.datasetId || selectedDataset;
      const query = buildQueryForVisual(visual);

      if (query?.dimensions?.length === 0 && query?.metrics?.length === 0) {
        updateVisual(visualId, { data: undefined, loading: false, error: undefined });
        return;
      }

      updateVisual(visualId, { loading: true, error: undefined });
      try {
        const res: any = await dashboardService.runBIQuery(ds, query);
        updateVisual(visualId, { data: res?.data, loading: false });
      } catch (e: any) {
        updateVisual(visualId, {
          loading: false,
          error: e?.message || "Query failed",
        });
      }
    },
    [visuals, selectedDataset, buildQueryForVisual, updateVisual]
  );

  // Auto-run when field set / config / dataset changes
  useEffect(() => {
    visuals.forEach(v => {
      const sig = JSON.stringify({
        f: v.fields.map(f => f.fieldId).sort(),
        l: v.config.limit,
        s: v.config.sortBy,
        d: v.config.sortDirection,
        ds: v.datasetId || selectedDataset,
      });
      if (v._sig !== sig) {
        (v as VisualConfig)._sig = sig;
        void runQueryForVisual(v.id);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visuals, selectedDataset]);

  // ------------------------------------------------------------------
  // Add / delete visuals
  // ------------------------------------------------------------------

  const addVisual = (type: string, field?: BIField) => {
    saveState();
    const id = `visual-${Date.now()}`;
    const newVisual: VisualConfig = {
      id,
      type,
      title: `New ${CHART_TYPES.find(c => c.id === type)?.name || "Visual"}`,
      datasetId: selectedDataset,
      fields: field
        ? [{ fieldId: field.id, role: field.type === "metric" ? "value" : "axis" }]
        : [],
      x: 20 + (visuals.length % 3) * 30,
      y: 20 + Math.floor(visuals.length / 3) * 30,
      width: 400,
      height: 280,
      config: { showLegend: true, showLabels: true, limit: 100, is3D: false },
    };
    setVisuals(prev => [...prev, newVisual]);
    setSelectedVisualId(id);
    return id;
  };

  const deleteVisual = (id: string) => {
    saveState();
    setVisuals(prev => prev.filter(v => v.id !== id));
    if (selectedVisualId === id) setSelectedVisualId(null);
  };

  // ------------------------------------------------------------------
  // Drag-and-drop
  // ------------------------------------------------------------------

  const handleFieldDropOnCanvas = (field: BIField) => {
    if (visuals.length === 0) {
      const type = field.type === "metric" ? "kpi" : "bar";
      addVisual(type, field);
    } else if (selectedVisual) {
      const role = field.type === "metric" ? "value" : "axis";
      const existing = selectedVisual.fields.find(f => f.fieldId === field.id);
      if (!existing) {
        updateVisual(selectedVisual.id, {
          fields: [...selectedVisual.fields, { fieldId: field.id, role }],
        });
      }
    } else {
      showSnackbar("Select a visual first or drop on empty canvas to create one", "info");
    }
  };

  const handleFieldDropOnWell = (wellId: string, field: BIField) => {
    if (!selectedVisual) return;
    saveState();

    const role = wellId === "well-axis" ? "axis" : wellId === "well-value" ? "value" : "legend";
    const existing = selectedVisual.fields.filter(f => f.role !== role);

    updateVisual(selectedVisual.id, {
      fields: [...existing, { fieldId: field.id, role, aggregation: field.aggregation }],
    });
  };

  const handleRemoveFieldFromWell = (wellId: string) => {
    if (!selectedVisual) return;
    saveState();

    const role = wellId === "well-axis" ? "axis" : wellId === "well-value" ? "value" : "legend";
    updateVisual(selectedVisual.id, {
      fields: selectedVisual.fields.filter(f => f.role !== role),
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { over, active, delta } = event;
    setActiveDragField(null);
    setDragOverCanvas(false);

    const visual = active.data.current?.visual as VisualConfig | undefined;
    if (visual && active.data.current?.isVisual) {
      updateVisual(visual.id, {
        x: Math.max(0, visual.x + delta.x),
        y: Math.max(0, visual.y + delta.y),
      });
      return;
    }

    const field = active.data.current?.field as BIField | undefined;
    if (!field) return;

    if (over?.id?.toString().startsWith("well-")) {
      handleFieldDropOnWell(over.id.toString(), field);
    } else if (over?.id === "canvas") {
      handleFieldDropOnCanvas(field);
    }
  };

  // ------------------------------------------------------------------
  // Save report
  // ------------------------------------------------------------------

  const handleSaveReport = async (name: string) => {
    if (!visuals.length) {
      showSnackbar("Add at least one visual", "warning");
      return;
    }
    if (!name?.trim()) {
      showSnackbar("Enter a report name", "error");
      return;
    }

    const allDims = new Set<string>();
    const allMets = new Set<string>();
    visuals.forEach(v => {
      v.fields.forEach(f => {
        if (f.role === "value") allMets.add(f.fieldId);
        else allDims.add(f.fieldId);
      });
    });

    const query: BIQueryRequest = {
      dimensions: [...allDims],
      metrics: [...allMets],
      limit: Math.max(...visuals.map(v => v.config.limit ?? 100)),
      includeTotals: true,
    };

    const visualization = {
      type: "canvas",
      config: {
        visuals: visuals.map(v => ({
          id: v.id,
          type: v.type,
          title: v.title,
          datasetId: v.datasetId,
          fields: v.fields,
          x: v.x, y: v.y, width: v.width, height: v.height,
          config: v.config,
        })),
      },
    };

    setSaving(true);
    showSpinner();
    try {
      if (editingReportId) {
        const payload: UpdateBIReportRequest = {
          name,
          datasetId: selectedDataset,
          query,
          visualization,
          visibility: "PRIVATE",
        };
        await dashboardService.updateBIReport(editingReportId, payload);
        showSnackbar("Report updated", "success");
      } else {
        const payload: CreateBIReportRequest = {
          name,
          datasetId: selectedDataset,
          query,
          visualization,
          visibility: "PRIVATE",
        };
        const res: any = await dashboardService.createBIReport(payload);
        setEditingReportId(res?.data?.id ?? null);
        showSnackbar("Report saved", "success");
      }
      await dashboardService.updatePreferences(CANVAS_PAGE_KEY, {
        widgets: visuals.map(visualToWidgetPreference),
      });
      showSnackbar("Dashboard widgets updated from canvas", "success");
    } catch (e: any) {
      showSnackbar(e?.message || "Failed to save report", "error");
    } finally {
      setSaving(false);
      hideSpinner();
    }
  };

  // ------------------------------------------------------------------
  // Refresh all
  // ------------------------------------------------------------------

  const handleRefreshAll = async () => {
    if (!visuals.length) return;
    setRefreshing(true);
    try {
      await Promise.all(visuals.map(v => runQueryForVisual(v.id)));
      showSnackbar("All visuals refreshed", "success");
    } finally {
      setRefreshing(false);
    }
  };

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------

  return (
    <Box className="h-[calc(100vh-120px)] flex flex-col overflow-hidden bg-white">
      {/* Toolbar */}
      <Paper elevation={1} className="flex items-center justify-between px-3 py-1.5 bg-white rounded-none border-b border-gray-200">
        <div className="flex items-center gap-2">
          <Typography variant="subtitle2" className="font-semibold text-gray-800">
            <DashboardIcon className="!w-3 !inline mr-1" />
            Power BI Workspace
          </Typography>
          <Divider orientation="vertical" flexItem className="mx-2" />
          <Tooltip title="Undo">
            <span>
              <IconButton size="small" onClick={handleUndo} disabled={undoStack.length === 0}>
                <Undo fontSize="small" className="text-gray-800" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Redo">
            <span>
              <IconButton size="small" onClick={handleRedo} disabled={redoStack.length === 0}>
                <Redo fontSize="small" className="text-gray-800" />
              </IconButton>
            </span>
          </Tooltip>
          <Divider orientation="vertical" flexItem className="mx-2" />
          <Button
            size="small"
            variant="outlined"
            startIcon={refreshing ? <CircularProgress size={14} color="inherit" /> : <PlayArrow />}
            onClick={handleRefreshAll}
            disabled={!visuals.length || refreshing}
          >
            Refresh All
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<DashboardIcon />}
            onClick={async () => {
              if (!visuals.length) return;
              try {
                await dashboardService.updatePreferences(CANVAS_PAGE_KEY, {
                  widgets: visuals.map(visualToWidgetPreference),
                });
                showSnackbar("Canvas pushed to dashboard", "success");
              } catch (e: any) {
                showSnackbar(e?.message || "Failed to push to dashboard", "error");
              }
            }}
            disabled={!visuals.length}
          >
            Push to Dashboard
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Chip
            label={`${visuals.length} Visual${visuals.length !== 1 ? "s" : ""}`}
            size="small"
            variant="outlined"
            className="text-gray-800"
          />
          <Button
            size="small"
            variant="contained"
            startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <Save />}
            className="!bg-primary"
            onClick={() => setSaveDialogOpen(true)}
            disabled={visuals.length === 0 || saving}
          >
            Save Report
          </Button>
        </div>
      </Paper>

      {/* Main */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
        onDragStart={event => {
          const field = event.active.data.current?.field as BIField | undefined;
          if (field) setActiveDragField(field);
        }}
        onDragOver={event => {
          const isDraggingField = !!event.active.data.current?.field;
          setDragOverCanvas(isDraggingField && event.over?.id === "canvas");
        }}
      >
        <div className="flex-1 flex overflow-hidden">
          {/* Left */}
          <Paper
            elevation={0}
            className="w-[240px] flex-shrink-0 bg-white border-r border-gray-200 rounded-none overflow-hidden flex flex-col"
          >
            <FieldPanel
              datasets={datasets}
              selectedDataset={selectedDataset}
              onDatasetChange={id => {
                setSelectedDataset(id);
                if (selectedVisual) {
                  updateVisual(selectedVisual.id, {
                    datasetId: id,
                    fields: [],
                    data: undefined,
                    error: undefined,
                  });
                }
              }}
              schema={schema}
              onAddField={handleFieldDropOnCanvas}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
            />
          </Paper>

          {/* Center */}
          <div className="flex-1 overflow-auto relative bg-[#f0f0f0]">
            <div
              className="absolute inset-0 opacity-30"
              style={{
                backgroundImage: "radial-gradient(circle, #d1d5db 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }}
            />
            <CanvasDropZone
              visuals={visuals}
              selectedVisualId={selectedVisualId}
              onSelectVisual={setSelectedVisualId}
              onDeleteVisual={deleteVisual}
              onUpdateVisual={updateVisual}
              isDragOver={dragOverCanvas}
            />
            {visuals.length === 0 && (
              <div className="absolute inset-0 bg-white flex items-center justify-center pointer-events-none">
                <div className="text-center">
                  <DashboardIcon sx={{ fontSize: 64, color: "#d1d5db", mb: 2 }} />
                  <Typography variant="h6" className="text-gray-400">
                    Drag fields here to create a visual
                  </Typography>
                  <Typography variant="body2" className="text-gray-300 mt-1">
                    Or double-click a field in the left panel
                  </Typography>
                </div>
              </div>
            )}
          </div>

          {/* Right */}
          <Paper
            elevation={0}
            className="w-[280px] flex-shrink-0 border-l bg-white border-gray-200 rounded-none overflow-hidden flex flex-col"
          >
            <VisualizationPanel
              selectedVisual={selectedVisual}
              onUpdateVisual={updates => selectedVisual && updateVisual(selectedVisual.id, updates)}
              onFieldDrop={handleFieldDropOnWell}
              onRemoveField={handleRemoveFieldFromWell}
            />
          </Paper>
        </div>

        <DragOverlay>
          {activeDragField && (
            <div className="flex items-center gap-2 px-3 py-2 bg-white rounded shadow-lg border border-blue-300 text-xs">
              {activeDragField.type === "metric"
                ? <Functions className="text-blue-500 !w-4 !h-4" />
                : activeDragField.type === "date"
                  ? <CalendarToday className="text-orange-500 !w-4 !h-4" />
                  : <Category className="text-green-500 !w-4 !h-4" />}
              <span className="font-medium">{activeDragField.name}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {/* Save Dialog */}
      <Dialog open={saveDialogOpen} onClose={() => setSaveDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle className="border-b border-gray-200 !p-3">
          <div>Save Report</div>
        </DialogTitle>
        <DialogContent className="!p-4">
          <TextField
            autoFocus
            fullWidth
            label="Report name"
            value={reportName}
            onChange={e => setReportName(e.target.value)}
          />
        </DialogContent>
        <DialogActions className="!border-t border-gray-200">
          <Button size="small" className="!border-gray-200 !text-gray-800" variant="outlined" onClick={() => setSaveDialogOpen(false)}>Cancel</Button>
          <Button
            size="small"
            variant="contained"
            disabled={saving}
            className="!bg-primary"
            onClick={async () => {
              await handleSaveReport(reportName);
              setSaveDialogOpen(false);
            }}
          >
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}