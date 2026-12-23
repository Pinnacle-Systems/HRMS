import React, {
    useEffect,
    useRef,
    useState,
    useCallback,
} from "react";

import Highcharts from "highcharts";
import HighchartsReactImport from "highcharts-react-official";
import type { HighchartsReactRefObject } from "highcharts-react-official";
import "highcharts/modules/exporting";
import "highcharts/modules/offline-exporting";

import "highcharts/highcharts-3d";
import "highcharts/modules/cylinder";
import "highcharts/modules/funnel3d";
import "highcharts/modules/pyramid3d";
import "highcharts/highcharts-more";
import { KeyboardArrowDown, KeyboardArrowLeft, KeyboardArrowRight, KeyboardArrowUp, PauseCircleOutlined, PlayArrowOutlined, Refresh, ZoomInOutlined, ZoomOutOutlined } from "@mui/icons-material";

const HighchartsReact: React.ComponentType<any> =
    (HighchartsReactImport as any)?.default ??
    (HighchartsReactImport as any);

/* ---------- tokens ---------- */

const PRIMARY = "#2a78d6";
const INK = "#0b0b0b";
const MUTED = "#807e77";

export const PALETTE_3D = [
    "#2a78d6",
    "#1baf7a",
    "#f5a623",
    "#e85d75",
    "#9b6dff",
    "#00b8d9",
    "#ff8a4c",
    "#8d99ae",
];

/* ---------- formatters ---------- */

const money = (v: number) =>
    `₹${Math.round(v ?? 0).toLocaleString("en-IN")}`;

const compact = (v: number) => {
    if (!Number.isFinite(v)) return "₹0";
    if (v >= 10000000) return `₹${(v / 10000000).toFixed(2)} Cr`;
    if (v >= 100000) return `₹${(v / 100000).toFixed(2)} L`;
    if (v >= 1000) return `₹${(v / 1000).toFixed(1)}K`;
    return money(v);
};

type Click = (index: number) => void;

export type Item = {
    label: string;
    value: number;
};

export type DataPoint =
    | number
    | { y: number; color?: string };

/* ---------- shared base ---------- */


const base = (
    chart: Highcharts.ChartOptions,
    onClick?: Click
): Highcharts.Options => ({
    chart: {
        backgroundColor: "transparent",
        style: {
            fontFamily: "system-ui,-apple-system,'Segoe UI',sans-serif",
        },
        animation: { duration: 400 },
        reflow: true,
        ...chart,
    },

    title: { text: undefined },

    credits: { enabled: false },

    exporting: {
        enabled: true,
        filename: "payroll-analytics-chart",
        fallbackToExportServer: true,
        buttons: {
            contextButton: {
                enabled: true,
                symbol: "menu",
                symbolSize: 14,
                symbolStroke: "#7a2b46",
                symbolStrokeWidth: 2,
                theme: {
                    fill: "transparent",
                    stroke: "transparent",
                    states: {
                        hover: {
                            fill: "rgba(122, 43, 70, 0.08)",
                        },
                        select: {
                            fill: "rgba(122, 43, 70, 0.12)",
                        },
                    },
                },
                menuItems: [
                    "downloadPNG",
                    "downloadJPEG",
                    // "downloadPDF",
                    "downloadSVG",
                ],
            },
        },
    },

    // legend: {
    //     enabled: false,
    //     itemStyle: {
    //         color: MUTED,
    //         fontSize: "12px",
    //         fontWeight: "500",
    //     },
    //     itemHoverStyle: { color: "var(--text-primary)" },
    // },

    legend: {
        enabled: false,
        layout: "horizontal",
        align: "center",
        verticalAlign: "bottom",
        floating: false,
        y: 0,
        padding: 6,
        margin: 12,
        itemDistance: 16,
        itemStyle: {
            color: MUTED,
            fontSize: "11px",
            fontWeight: "500",
        },
        itemHoverStyle: {
            color: "var(--text-primary)",
        },
        symbolWidth: 10,
        symbolHeight: 10,
        symbolRadius: 5,
    },

    tooltip: {
        outside: true,
        style: { fontSize: "12px" },
    },

    plotOptions: {
        series: {
            cursor: onClick ? "pointer" : undefined,
            point: {
                events: {
                    click: function (this: Highcharts.Point) {
                        const idx = this.index;

                        if (
                            onClick &&
                            typeof idx === "number" &&
                            idx >= 0
                        ) {
                            onClick(idx);
                        }
                    },
                },
            },
        },
    },
});


const axisLabel = {
    style: {
        color: MUTED,
        fontSize: "11px",
    },
};

/* ============================================================
   CONTROL OPTIONS
   ============================================================ */

export type ControlOpts = {
    enable2D?: boolean;
    play?: boolean;
    reset?: boolean;
    initialAlpha?: number;
    initialBeta?: number;
    rotateSpeed?: number;
};

/* ============================================================
   3D ANGLE HELPERS
   ============================================================ */

const ROTATION_STEP = 5;
const ZOOM_STEP = 1.25;
const ZOOM_MIN = 0.6;
const ZOOM_MAX = 3;
const CONTROL_ANIMATION_DURATION = 250;

const getAngles = (
    chart: Highcharts.Chart
): { alpha: number; beta: number } => {
    const options3d =
        (chart.options.chart as any)?.options3d ?? {};

    return {
        alpha: Number(options3d.alpha ?? 15),
        beta: Number(options3d.beta ?? 0),
    };
};

const setAngles = (
    chart: Highcharts.Chart,
    alpha: number,
    beta: number
) => {
    if (!chart) return;

    const safeAlpha = Math.max(-90, Math.min(90, alpha));
    const safeBeta = ((beta % 360) + 360) % 360;

    // Single update + redraw with no internal animation:
    // our own requestAnimationFrame loop provides the easing.
    chart.update(
        {
            chart: {
                options3d: {
                    enabled: true,
                    alpha: safeAlpha,
                    beta: safeBeta,
                },
            },
        } as Highcharts.Options,
        true,
        false,
        false
    );
};

const easeInOut = (t: number) =>
    t < 0.5
        ? 4 * t * t * t
        : 1 - Math.pow(-2 * t + 2, 3) / 2;

/* ============================================================
   CHART CONTROL BAR
   ============================================================ */

const ChartControls: React.FC<{
    chartRef: React.RefObject<HighchartsReactRefObject | null>;
    zoomLayerRef: React.RefObject<HTMLDivElement | null>;
    opts: ControlOpts;
}> = ({ chartRef, zoomLayerRef, opts }) => {
    const initialAlpha = opts.initialAlpha ?? 15;
    const initialBeta = opts.initialBeta ?? 15;

    const [is3D, setIs3D] = useState(true);
    const [playing, setPlaying] = useState(false);

    const animationRef = useRef<number | null>(null);
    const rotateFrameRef = useRef<number | null>(null);
    const animationCleanupRef = useRef<(() => void) | null>(null);
    const zoomFrameRef = useRef<number | null>(null);

    const zoomRef = useRef(1);
    const mountedRef = useRef(true);

    const rotateStartTimeRef = useRef(0);

    /* ---------- cancel angle animation ---------- */

    const cancelSmoothAnimation = useCallback(() => {
        if (animationRef.current !== null) {
            cancelAnimationFrame(animationRef.current);
            animationRef.current = null;
        }
    }, []);

    /* ---------- stop rotate ---------- */

    const stopPlay = useCallback(() => {
        if (rotateFrameRef.current !== null) {
            cancelAnimationFrame(rotateFrameRef.current);
            rotateFrameRef.current = null;
        }

        // Restore original point values when a data animation is paused.
        animationCleanupRef.current?.();
        animationCleanupRef.current = null;
        setPlaying(false);
    }, []);

    /* ---------- current angles ---------- */

    const readCurrentAngles = useCallback(() => {
        const chart = chartRef.current?.chart;

        if (!chart) {
            return {
                alpha: initialAlpha,
                beta: initialBeta,
            };
        }

        return getAngles(chart);
    }, [chartRef, initialAlpha, initialBeta]);

    /* ---------- smooth angle animation ---------- */

    const animateAngles = useCallback(
        (
            targetAlpha: number,
            targetBeta: number,
            duration = CONTROL_ANIMATION_DURATION,
            onDone?: () => void
        ) => {
            const chart = chartRef.current?.chart;

            if (!chart) return;

            cancelSmoothAnimation();

            const current = getAngles(chart);

            const startAlpha = current.alpha;
            const startBeta = current.beta;

            const deltaAlpha = targetAlpha - startAlpha;

            // Shortest path around the 360-degree circle.
            const deltaBeta =
                ((targetBeta - startBeta + 540) % 360) - 180;

            const startTime = performance.now();

            const animate = (now: number) => {
                const liveChart = chartRef.current?.chart;

                if (!liveChart) {
                    animationRef.current = null;
                    return;
                }

                const progress = Math.min(
                    (now - startTime) / duration,
                    1
                );

                const eased = easeInOut(progress);

                if (progress < 1) {
                    setAngles(
                        liveChart,
                        startAlpha + deltaAlpha * eased,
                        startBeta + deltaBeta * eased
                    );

                    animationRef.current =
                        requestAnimationFrame(animate);
                } else {
                    // Land exactly on the target.
                    setAngles(liveChart, targetAlpha, targetBeta);
                    animationRef.current = null;
                    onDone?.();
                }
            };

            animationRef.current =
                requestAnimationFrame(animate);
        },
        [chartRef, cancelSmoothAnimation]
    );

    /* ---------- smooth zoom (scales the whole chart) ---------- */

    const cancelZoomAnimation = useCallback(() => {
        if (zoomFrameRef.current !== null) {
            cancelAnimationFrame(zoomFrameRef.current);
            zoomFrameRef.current = null;
        }
    }, []);

    const applyScale = useCallback(
        (scale: number) => {
            const el = zoomLayerRef.current;
            if (!el) return;

            // Target the SVG directly so vector geometry is re-scaled, not rasterized.
            const svg = el.querySelector("svg");
            if (!svg) return;

            svg.style.transformOrigin = "50% 50%";
            svg.style.transform =
                Math.abs(scale - 1) < 0.001 ? "" : `scale(${scale})`;
            svg.style.willChange = "transform";
            svg.style.backfaceVisibility = "hidden";
        },
        [zoomLayerRef]
    );

    const animateZoom = useCallback(
        (
            target: number,
            duration = CONTROL_ANIMATION_DURATION
        ) => {
            cancelZoomAnimation();

            const clamped = Math.max(
                ZOOM_MIN,
                Math.min(ZOOM_MAX, target)
            );

            const start = zoomRef.current;
            const startTime = performance.now();

            const step = (now: number) => {
                const progress = Math.min(
                    (now - startTime) / duration,
                    1
                );

                const value =
                    start + (clamped - start) * easeInOut(progress);

                zoomRef.current = value;
                applyScale(value);

                if (progress < 1) {
                    zoomFrameRef.current =
                        requestAnimationFrame(step);
                } else {
                    zoomRef.current = clamped;
                    applyScale(clamped);
                    zoomFrameRef.current = null;
                }
            };

            zoomFrameRef.current = requestAnimationFrame(step);
        },
        [applyScale, cancelZoomAnimation]
    );

    /* ---------- rotate and tilt ---------- */

    const nudge = (dAlpha: number, dBeta: number) => {
        const chart = chartRef.current?.chart;

        if (!chart || !is3D) return;

        stopPlay();

        const current = readCurrentAngles();

        const nextAlpha = Math.max(
            -90,
            Math.min(90, current.alpha + dAlpha)
        );

        const nextBeta = current.beta + dBeta;

        animateAngles(nextAlpha, nextBeta);
    };

    /* ---------- 2D / 3D toggle (animated) ---------- */

    const enable3D = (chart: Highcharts.Chart) => {
        chart.update(
            {
                chart: {
                    options3d: {
                        enabled: true,
                        alpha: 0,
                        beta: 0,
                        depth: 70,
                        viewDistance: 25,
                    },
                },
            } as Highcharts.Options,
            true,
            false,
            false
        );
    };

    const toggle2D = (to3D: boolean) => {
        stopPlay();
        cancelSmoothAnimation();

        const chart = chartRef.current?.chart;

        if (!chart || to3D === is3D) return;

        setIs3D(to3D);

        if (to3D) {
            // Start flat, then rise into the default 3D view.
            enable3D(chart);
            animateAngles(initialAlpha, initialBeta, 500);
        } else {
            // Ease to a flat top-down view, then switch 3D off.
            animateAngles(0, 0, 400, () => {
                const live = chartRef.current?.chart;

                if (!live) return;

                live.update(
                    {
                        chart: {
                            options3d: {
                                enabled: false,
                                alpha: 0,
                                beta: 0,
                            },
                        },
                    } as Highcharts.Options,
                    true,
                    false,
                    false
                );
            });
        }
    };

    /* ---------- zoom ---------- */

    const handleZoomIn = () => {
        animateZoom(zoomRef.current * ZOOM_STEP);
    };

    const handleZoomOut = () => {
        animateZoom(zoomRef.current / ZOOM_STEP);
    };

    /* ========================================================
       ROTATE PLAY ACTION

       Fast acceleration followed by natural deceleration.
       It is not an endless rotation.
       ======================================================== */

    const togglePlay = useCallback(() => {
        if (playing) {
            stopPlay();
            return;
        }

        const chart = chartRef.current?.chart;
        if (!chart || !chart.series.length) return;

        cancelSmoothAnimation();
        animationCleanupRef.current?.();
        animationCleanupRef.current = null;

        const chartType = String(
            (chart.options.chart as any)?.type ??
            chart.series[0]?.type ??
            "column"
        );
        const getSeriesType = (series: Highcharts.Series) =>
            String((series as any).type || chartType);

        type ElementSnapshot = {
            element: SVGElement;
            transform: string;
            transformOrigin: string;
            transformBox: string;
            filter: string;
            opacity: string;
            strokeDasharray: string;
            strokeDashoffset: string;
            svgTransform: string | null;
        };

        const snapshots: ElementSnapshot[] = [];
        const createdHighlights: SVGElement[] = [];
        const remember = (element?: SVGElement | null) => {
            if (!element || snapshots.some((item) => item.element === element)) return;
            const style = (element as any).style as CSSStyleDeclaration;
            snapshots.push({
                element,
                transform: style?.transform ?? "",
                transformOrigin: style?.transformOrigin ?? "",
                transformBox: (style as any)?.transformBox ?? "",
                filter: style?.filter ?? "",
                opacity: style?.opacity ?? "",
                strokeDasharray: style?.strokeDasharray ?? "",
                strokeDashoffset: style?.strokeDashoffset ?? "",
                svgTransform: element.getAttribute("transform"),
            });
        };

        const restoreVisuals = () => {
            snapshots.forEach((item) => {
                const style = (item.element as any).style as CSSStyleDeclaration;
                if (!style) return;
                style.transform = item.transform;
                style.transformOrigin = item.transformOrigin;
                (style as any).transformBox = item.transformBox;
                style.filter = item.filter;
                style.opacity = item.opacity;
                style.strokeDasharray = item.strokeDasharray;
                style.strokeDashoffset = item.strokeDashoffset;
                if (item.svgTransform === null) {
                    item.element.removeAttribute("transform");
                } else {
                    item.element.setAttribute("transform", item.svgTransform);
                }
            });
            createdHighlights.forEach((element) => element.remove());
        };

        const allPoints = chart.series.flatMap((series) =>
            series.points.map((point, index) => ({
                series,
                point: point as any,
                index,
                type: getSeriesType(series),
            }))
        );

        const piePoints = allPoints.filter(({ type }) => type === "pie");
        const barTypes = ["bar", "column", "cylinder"];
        const lineTypes = ["line", "spline", "areaspline", "area"];
        const shapeTypes = ["funnel3d", "pyramid3d", "waterfall"];
        const isPie = piePoints.length > 0;
        const isBar = allPoints.some(({ type }) => barTypes.includes(type));
        const isLine = allPoints.some(({ type }) => lineTypes.includes(type));
        const isShape = allPoints.some(({ type }) => shapeTypes.includes(type));
        const pieSeriesForAnimation = isPie
            ? (chart.series.find((series) => getSeriesType(series) === "pie") as any)
            : null;
        const pieBaseStartAngle = Number(pieSeriesForAnimation?.options?.startAngle ?? 0);

        // Capture the real SVG elements once. No data values or chart
        // options are modified by this animation.
        if (isPie) {
            const cx = chart.plotLeft + chart.plotWidth / 2;
            const cy = chart.plotTop + chart.plotHeight / 2;
            piePoints.forEach(({ point }) => {
                const graphic = point.graphic?.element as SVGElement | undefined;
                if (!graphic) return;
                remember(graphic);
                (graphic as any).__dotPieCenter = { cx, cy };
            });
        } else {
            allPoints.forEach(({ point }) => remember(point.graphic?.element as SVGElement));

            chart.series.forEach((series: any) => {
                const graph = series.graph?.element as SVGElement | undefined;
                if (graph && (isLine || isShape)) {
                    remember(graph);

                    if (isLine && typeof (graph as any).getTotalLength === "function") {
                        try {
                            const length = (graph as any).getTotalLength();
                            const highlight = graph.cloneNode(false) as SVGElement;
                            highlight.removeAttribute("id");
                            highlight.setAttribute("fill", "none");
                            highlight.setAttribute("stroke", "#ffffff");
                            highlight.setAttribute("stroke-width", "4");
                            highlight.setAttribute("stroke-linecap", "round");
                            highlight.setAttribute("stroke-dasharray", `${Math.max(24, length * 0.14)} ${Math.max(1, length)}`);
                            highlight.setAttribute("pointer-events", "none");
                            highlight.style.filter = "drop-shadow(0 0 5px rgba(42,120,214,.95))";
                            graph.parentNode?.appendChild(highlight);
                            createdHighlights.push(highlight);
                        } catch {
                            // Some renderer paths do not expose getTotalLength.
                        }
                    }
                }

                const area = series.area?.element as SVGElement | undefined;
                if (area && isLine) remember(area);
            });
        }

        setPlaying(true);
        rotateStartTimeRef.current = 0;

        const restore = () => {
            restoreVisuals();
            if (isPie && pieSeriesForAnimation && !pieSeriesForAnimation.destroyed) {
                pieSeriesForAnimation.update({ startAngle: pieBaseStartAngle } as any, false);
                chart.redraw(false);
            }
            animationCleanupRef.current = null;
        };
        animationCleanupRef.current = restore;

        const animateVisuals = (timestamp: number) => {
            const liveChart = chartRef.current?.chart;
            if (!liveChart || !mountedRef.current) {
                rotateFrameRef.current = null;
                restore();
                if (mountedRef.current) setPlaying(false);
                return;
            }

            if (!rotateStartTimeRef.current) {
                rotateStartTimeRef.current = timestamp;
            }

            const elapsed = timestamp - rotateStartTimeRef.current;
            const cycle = elapsed / 1000;

            if (isPie) {
                // Preserve the original pie animation: a smooth 720-degree
                // startAngle spin over 3.6 seconds, then return to its base angle.
                const duration = 3600;
                const progress = Math.min(elapsed / duration, 1);
                const angle = pieBaseStartAngle + 720 * easeInOut(progress);
                if (pieSeriesForAnimation) {
                    pieSeriesForAnimation.update({ startAngle: angle } as any, false);
                    liveChart.redraw(false);
                }
                if (progress >= 1) {
                    rotateFrameRef.current = null;
                    restore();
                    if (mountedRef.current) setPlaying(false);
                    return;
                }
            } else if (isBar) {
                // Individual bars perform a staggered 3D flip/reveal sweep.
                // The chart frame, axes and grid remain completely stationary.
                allPoints.forEach(({ point, index, type }, flatIndex) => {
                    if (!barTypes.includes(type)) return;
                    const graphic = point.graphic?.element as SVGElement | undefined;
                    if (!graphic) return;

                    const style = (graphic as any).style as CSSStyleDeclaration;
                    const phase = ((elapsed / 1500) - index * 0.22 - flatIndex * 0.035) % 1;
                    const normalized = phase < 0 ? phase + 1 : phase;
                    const reveal = Math.max(0, Math.sin(normalized * Math.PI));
                    const flip = (1 - reveal) * 72;
                    const scale = 0.82 + reveal * 0.18;
                    style.transformBox = "fill-box";
                    style.transformOrigin = "center center";
                    style.transform = `perspective(700px) rotateY(${flip}deg) scale(${scale})`;
                    style.filter = `brightness(${1 + reveal * 0.38}) saturate(${1.2 + reveal * 0.45}) drop-shadow(0 4px ${5 + reveal * 12}px rgba(42,120,214,${0.2 + reveal * 0.48}))`;
                    style.opacity = String(0.72 + reveal * 0.28);
                });
            } else if (isLine) {
                // A bright travelling highlight races along each line;
                // point markers breathe independently and area fills glow.
                chart.series.forEach((series: any, seriesIndex) => {
                    const graph = series.graph?.element as SVGElement | undefined;
                    const highlight = createdHighlights[seriesIndex];
                    if (graph && highlight && typeof (graph as any).getTotalLength === "function") {
                        try {
                            const length = (graph as any).getTotalLength();
                            highlight.setAttribute("stroke-dashoffset", String(-(elapsed * 0.22) % Math.max(1, length)));
                        } catch { /* Ignore unsupported SVG path metrics. */ }
                    }
                    series.points.forEach((point: any, index: number) => {
                        const marker = point.graphic?.element as SVGElement | undefined;
                        if (!marker) return;
                        const pulse = (Math.sin(cycle * 4 - index * 0.8 - seriesIndex * 0.5) + 1) / 2;
                        const style = (marker as any).style as CSSStyleDeclaration;
                        style.transformBox = "fill-box";
                        style.transformOrigin = "center";
                        style.transform = `scale(${0.82 + pulse * 0.62})`;
                        style.filter = `drop-shadow(0 0 ${3 + pulse * 8}px rgba(42,120,214,${0.35 + pulse * 0.55}))`;
                    });
                    const area = series.area?.element as SVGElement | undefined;
                    if (area) {
                        const pulse = (Math.sin(cycle * 2.4 - seriesIndex * 0.6) + 1) / 2;
                        (area as any).style.opacity = String(0.48 + pulse * 0.42);
                        (area as any).style.filter = `drop-shadow(0 0 ${2 + pulse * 7}px rgba(42,120,214,.35))`;
                    }
                });
            } else if (isShape) {
                // Funnel/pyramid/waterfall segments illuminate and lift
                // one after another without changing their data.
                allPoints.forEach(({ point, index, type }) => {
                    if (!shapeTypes.includes(type)) return;
                    const graphic = point.graphic?.element as SVGElement | undefined;
                    if (!graphic) return;
                    const wave = (Math.sin(cycle * 3.2 - index * 0.85) + 1) / 2;
                    const style = (graphic as any).style as CSSStyleDeclaration;
                    style.transformBox = "fill-box";
                    style.transformOrigin = "center center";
                    style.transform = `translateY(${(1 - wave) * 7}px) scale(${0.94 + wave * 0.06})`;
                    style.filter = `brightness(${1 + wave * 0.3}) drop-shadow(0 4px ${4 + wave * 9}px rgba(42,120,214,${0.2 + wave * 0.45}))`;
                    style.opacity = String(0.76 + wave * 0.24);
                });
            } else {
                // Fallback for other SVG series: a clear glow pulse on
                // each plotted point, never on the chart container.
                allPoints.forEach(({ point, index }) => {
                    const graphic = point.graphic?.element as SVGElement | undefined;
                    if (!graphic) return;
                    const pulse = (Math.sin(cycle * 3.5 - index * 0.7) + 1) / 2;
                    const style = (graphic as any).style as CSSStyleDeclaration;
                    style.filter = `brightness(${1 + pulse * 0.35}) drop-shadow(0 0 ${3 + pulse * 9}px rgba(42,120,214,.65))`;
                    style.opacity = String(0.78 + pulse * 0.22);
                });
            }

            rotateFrameRef.current = requestAnimationFrame(animateVisuals);
        };

        rotateFrameRef.current = requestAnimationFrame(animateVisuals);
    }, [
        playing,
        chartRef,
        stopPlay,
        cancelSmoothAnimation,
    ]);

    /* ---------- reset (animated: angles + zoom) ---------- */

    const resetView = () => {
        stopPlay();
        cancelSmoothAnimation();

        const chart = chartRef.current?.chart;

        if (!chart) return;

        if (!is3D) {
            // Back to 3D first (flat), then animate up to the default view.
            enable3D(chart);
            setIs3D(true);
        }

        // Animate from the CURRENT angles to the defaults.
        animateAngles(initialAlpha, initialBeta, 600);
        animateZoom(1, 450);
    };

    /* ---------- cleanup ---------- */

    useEffect(() => {
        mountedRef.current = true;

        return () => {
            mountedRef.current = false;

            if (rotateFrameRef.current !== null) {
                cancelAnimationFrame(rotateFrameRef.current);
                rotateFrameRef.current = null;
            }

            if (animationRef.current !== null) {
                cancelAnimationFrame(animationRef.current);
                animationRef.current = null;
            }

            if (zoomFrameRef.current !== null) {
                cancelAnimationFrame(zoomFrameRef.current);
                zoomFrameRef.current = null;
            }
        };
    }, []);

    /* ---------- toolbar styles ---------- */

    // const groupStyle: React.CSSProperties = {
    //     display: "flex",
    //     alignItems: "center",
    //     // gap: 3,
    //     border: "1px solid rgba(133, 15, 56, 0.66)",
    //     borderRadius: 5,
    //     // padding: 2,
    //     background: "var(--bg-primary)",
    //     height: "25px"
    // };

    const buttonStyle: React.CSSProperties = {
        width: 26,
        height: 24,
        minWidth: 26,
        padding: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        // border: "1px solid rgba(243, 27, 99, 0.79)",
        borderRadius: 5,
        background: "var(--bg-primary)",
        color: "#a72c57",
        cursor: "pointer",
        transition: "all 0.2s ease",
    };

    const groupStyle: React.CSSProperties = {
        display: "flex",
        alignItems: "center",
        gap: 2,
        padding: 2,
        borderRadius: 6,
        background: "rgba(122, 43, 70, 0.045)",
        border: "1px solid var(--border-color)",
    };

    /* ---------- toolbar UI ---------- */

    return (
        <div
            style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 4,
                alignItems: "center",
                justifyContent: "flex-end",
                width: "100%",
                // border:"1px solid red"
            }}
        >
            {opts.enable2D !== false && (
                <div style={groupStyle}>
                    <button
                        type="button"
                        style={{
                            ...buttonStyle,
                            background: !is3D ? "#7a2b46" : "var(--bg-primary)",
                            color: !is3D ? "white" : "#7a2b46",
                            fontSize: 11,
                            fontWeight: 700,
                        }}
                        onClick={() => toggle2D(false)}
                    >
                        2D
                    </button>

                    <button
                        type="button"
                        style={{
                            ...buttonStyle,
                            background: is3D ? "#7a2b46" : "var(--bg-primary)",
                            color: is3D ? "white" : "#7a2b46",
                            fontSize: 11,
                            fontWeight: 700,
                        }}
                        onClick={() => toggle2D(true)}
                    >
                        3D
                    </button>
                </div>
            )}

            {is3D && (
                <div style={groupStyle}>
                    <button
                        type="button"
                        style={buttonStyle}
                        onClick={() => nudge(0, -ROTATION_STEP)}
                        title="Rotate Left"
                        aria-label="Rotate Left"
                    >
                        {/* <Icon d={Icons.Left} size={17} /> */}
                        <KeyboardArrowLeft className="!w-4" />
                    </button>

                    <button
                        type="button"
                        style={buttonStyle}
                        onClick={() => nudge(0, ROTATION_STEP)}
                        title="Rotate Right"
                        aria-label="Rotate Right"
                    >
                        {/* <Icon d={Icons.Right} size={17} /> */}
                        <KeyboardArrowRight className="!w-4" />
                    </button>

                    <button
                        type="button"
                        style={buttonStyle}
                        onClick={() => nudge(-ROTATION_STEP, 0)}
                        title="Tilt Up"
                        aria-label="Tilt Up"
                    >
                        {/* <Icon d={Icons.Up} size={17} /> */}
                        <KeyboardArrowUp className="!w-4" />
                    </button>

                    <button
                        type="button"
                        style={buttonStyle}
                        onClick={() => nudge(ROTATION_STEP, 0)}
                        title="Tilt Down"
                        aria-label="Tilt Down"
                    >
                        {/* <Icon d={Icons.Down} size={17} /> */}
                        <KeyboardArrowDown className="!w-4" />
                    </button>
                </div>
            )}

            <div style={groupStyle}>
                <button
                    type="button"
                    style={buttonStyle}
                    onClick={handleZoomIn}
                    title="Zoom In"
                    aria-label="Zoom In"
                >
                    {/* <Icon d={Icons.ZoomIn} size={16} /> */}
                    <ZoomInOutlined className="!w-4" />
                </button>

                <button
                    type="button"
                    style={buttonStyle}
                    onClick={handleZoomOut}
                    title="Zoom Out"
                    aria-label="Zoom Out"
                >
                    {/* <Icon d={Icons.ZoomOut} size={16} /> */}
                    <ZoomOutOutlined className="!w-4" />
                </button>
            </div>

            {(opts.play !== false || opts.reset !== false) && (
                <div style={groupStyle}>
                    {opts.play !== false && (
                        <button
                            type="button"
                            style={{
                                ...buttonStyle,
                                // background: playing
                                //     ? "#7a2b46"
                                //     : "var(--bg-primary)",
                                // height: "20px"
                            }}
                            onClick={togglePlay}
                            title={playing ? "Pause" : "Rotate"}
                            aria-label={playing ? "Pause rotation" : "Rotate chart"}
                        >
                            {/* <Icon
                                d={playing ? Icons.Pause : Icons.Play}
                                color={playing ? "white" : "#7a2b46"}
                                size={17}
                            /> */}
                            {!playing ? <PlayArrowOutlined className={playing ? "text-white" : "#7a2b46"} /> : <PauseCircleOutlined className={playing ? "#7a2b46" : "#7a2b46"} />}
                        </button>
                    )}

                    {opts.reset !== false && (
                        <button
                            type="button"
                            style={buttonStyle}
                            onClick={resetView}
                            title="Reset View"
                            aria-label="Reset View"
                        >
                            {/* <Icon d={Icons.Reset} size={17} /> */}
                            <Refresh />
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};

/* ============================================================
   CHART3D WRAPPER
   Responsive chart sizing + resize support + zoom layer.
   ============================================================ */

export const Chart3D: React.FC<{
    chartKey: string;
    chartTitle: string;
    options: Highcharts.Options;
    controlOpts?: ControlOpts;
    height?: number | string;
}> = ({ chartKey, chartTitle, options, controlOpts, height = "100%" }) => {
    const chartRef = useRef<HighchartsReactRefObject | null>(null);
    const chartHostRef = useRef<HTMLDivElement | null>(null);
    const zoomLayerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const svg = zoomLayerRef.current?.querySelector("svg");
        if (svg) { svg.style.transform = ""; svg.style.transformOrigin = ""; }
    }, [chartKey]);

    useEffect(() => {
        const host = chartHostRef.current;
        if (!host) return;

        let animationFrame = 0;
        const resizeChart = () => {
            cancelAnimationFrame(animationFrame);
            animationFrame = requestAnimationFrame(() => {
                const chart = chartRef.current?.chart;
                if (!chart) return;
                const width = host.clientWidth;
                const h = host.clientHeight;
                if (width > 0 && h > 0) chart.setSize(width, h, false);
            });
        };

        const observer = new ResizeObserver(resizeChart);
        observer.observe(host);
        resizeChart();

        return () => { observer.disconnect(); cancelAnimationFrame(animationFrame); };
    }, [chartKey, height]);


    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                height,
                minWidth: 0,
                minHeight: 0,
                overflow: "hidden",
                position: "relative",
            }}
        >
            <div
                style={{
                    flex: "0 0 auto",
                    alignItems: "right",
                    width: "100%",
                }}
            >
                <ChartControls
                    key={chartKey}
                    chartRef={chartRef}
                    zoomLayerRef={zoomLayerRef}
                    opts={{
                        enable2D: true,
                        play: true,
                        reset: true,
                        rotateSpeed: 3,
                        initialAlpha: 15,
                        initialBeta: 15,
                        ...(controlOpts ?? {}),
                    }}
                />
            </div>

            <div
                ref={chartHostRef}
                style={{
                    flex: "1 1 0",
                    width: "100%",
                    minWidth: 0,
                    minHeight: 0,
                    height: 0,
                    position: "relative",
                    overflow: "hidden",
                }}
            >
                <div
                    ref={zoomLayerRef}
                    style={{
                        width: "100%",
                        height: "100%",
                        // transformOrigin: "50% 50%",
                        // willChange: "transform",
                    }}
                >
                    <HighchartsReact
                        key={chartKey}
                        highcharts={Highcharts}
                        // options={{
                        //     ...options,
                        //     chart: {
                        //         ...options.chart,
                        //         reflow: true,
                        //         width: undefined,
                        //         height: undefined,
                        //     },
                        // }}

                        options={{
                            ...options,

                            exporting: {
                                ...options.exporting,
                                enabled: true,
                                fallbackToExportServer: true,

                                filename: chartTitle
                                    .trim()
                                    .toLowerCase()
                                    .replace(/[^a-z0-9]+/g, "-")
                                    .replace(/^-|-$/g, ""),

                                // Add title only to the exported chart.
                                chartOptions: {
                                    ...options.exporting?.chartOptions,
                                    title: {
                                        text: chartTitle,
                                        align: "center",
                                        style: {
                                            fontSize: "18px",
                                            fontWeight: "700",
                                            color: "#3aebd9",
                                        },
                                        margin: 25,
                                    },
                                },
                            },

                            // chart: {
                            //     ...options.chart,
                            //     reflow: true,
                            //     // width: undefined,
                            //     // height: undefined,
                            // },
                            chart: {
                                ...options.chart,
                                reflow: true,
                                spacingTop: 30,
                                spacingRight: 40,
                                spacingBottom: 45,
                                spacingLeft: 10,
                            },
                        }}

                        ref={chartRef}
                        containerProps={{
                            style: {
                                width: "100%",
                                height: "100%",
                                minWidth: 0,
                                minHeight: 0,
                            },
                        }}
                    />
                </div>
            </div>
        </div>
    );
};

/* ============================================================
   CHART FACTORY FUNCTIONS (unchanged)
   ============================================================ */

/* ============================================================
   1. COLUMN 3D
   ============================================================ */
export const column3D = (
    categories: string[],
    series: { name: string; data: DataPoint[]; color: string }[],
    onClick?: Click,
    opts: { money?: boolean; colors?: string[]; colorByPoint?: boolean } = {}
): Highcharts.Options => {
    const fmtAxis = (v: number) => (opts.money === false ? String(Math.round(v)) : compact(v));
    const fmtTip = (v: number) => (opts.money === false ? String(Math.round(v)) : money(v));

    return {
        ...base(
            {
                type: "column",
                options3d: { enabled: true, alpha: 15, beta: 15, depth: 70, viewDistance: 25 },
            },
            onClick
        ),
        // legend: {
        //     enabled: true,
        //     align: "right",
        //     verticalAlign: "top",
        //     itemStyle: { color: MUTED },
        //     itemHoverStyle: { color: "var(--text-primary)" },
        // },
        legend: {
            enabled: true,
            layout: "horizontal",
            align: "center",
            verticalAlign: "bottom",
            floating: false,
            y: 0,
            padding: 6,
            margin: 12,
            itemDistance: 16,
            itemStyle: {
                color: MUTED,
                fontSize: "11px",
                fontWeight: "500",
            },
            itemHoverStyle: {
                color: "var(--text-primary)",
            },
            symbolWidth: 10,
            symbolHeight: 10,
        },
        xAxis: { categories, labels: axisLabel, gridLineColor: "rgba(20,38,58,0.06)" },
        yAxis: {
            title: { text: undefined },
            labels: { ...axisLabel, formatter() { return fmtAxis(this.value as number); } },
            gridLineColor: "rgba(20,38,58,0.06)",
        },
        tooltip: {
            outside: true,
            shared: true,
            pointFormatter(this: Highcharts.Point) {
                return `<span style="color:${this.color}">●</span> ${this.series.name}: <b>${fmtTip((this.y as number) ?? 0)}</b>${opts.money === false ? " employees" : ""}<br/>`;
            },
        },
        plotOptions: {
            column: {
                depth: 30,
                groupZPadding: 10,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.35)",
                edgeWidth: 1,
                edgeColor: "rgba(0,0,0,0.15)",
                borderRadius: 4,
                colorByPoint: opts.colorByPoint ?? false,
                colors: opts.colorByPoint ? opts.colors ?? PALETTE_3D : undefined,
                cursor: onClick ? "pointer" : undefined,
                point: {
                    events: {
                        click: function (this: Highcharts.Point) {
                            const idx = this.index;
                            if (onClick && typeof idx === "number" && idx >= 0) onClick(idx);
                        },
                    },
                },
            },
        },
        series: series.map((s) => ({
            type: "column" as const,
            ...s,
            data: opts.colorByPoint
                ? s.data.map((d) => (typeof d === "number" ? d : { y: d.y }))
                : s.data,
        })),
    };
};

/* ============================================================
   2. GROUPED BAR 3D
   ============================================================ */
export const groupedBar3D = (
    categories: string[],
    series: { name: string; data: number[]; color: string }[],
    onClick?: Click,
    opts: { money?: boolean } = {}
): Highcharts.Options => {
    const fmt = (v: number) => (opts.money === false ? String(Math.round(v)) : compact(v));
    const fmtTip = (v: number) => (opts.money === false ? String(Math.round(v)) : money(v));
    return {
        ...base(
            {
                type: "column",
                inverted: true,
                options3d: { enabled: true, alpha: 10, beta: 10, depth: 50, viewDistance: 25 },
            },
            onClick
        ),
        // legend: {
        //     enabled: true,
        //     align: "right",
        //     verticalAlign: "top",
        //     itemStyle: { color: MUTED, fontSize: 11 },
        //     itemHoverStyle: { color: "var(--text-primary)" },
        // },
        legend: {
            enabled: true,
            layout: "horizontal",
            align: "center",
            verticalAlign: "bottom",
            floating: false,
            y: 0,
            padding: 6,
            margin: 12,
            itemDistance: 16,
            itemStyle: {
                color: MUTED,
                fontSize: "11px",
                fontWeight: "500",
            },
            itemHoverStyle: {
                color: "var(--text-primary)",
            },
            symbolWidth: 10,
            symbolHeight: 10,
        },
        xAxis: { categories, labels: axisLabel, reversed: true, gridLineColor: "rgba(20,38,58,0.06)" },
        yAxis: {
            title: { text: undefined },
            labels: { ...axisLabel, formatter() { return fmt(this.value as number); } },
            gridLineColor: "rgba(20,38,58,0.06)",
        },
        tooltip: {
            outside: true,
            shared: true,
            pointFormatter(this: Highcharts.Point) {
                return `<span style="color:${this.color}">●</span> ${this.series.name}: <b>${fmtTip((this.y as number) ?? 0)}</b><br/>`;
            },
        },
        plotOptions: {
            column: {
                depth: 28,
                groupZPadding: 8,
                borderWidth: 0,
                borderRadius: 3,
                edgeWidth: 1,
                edgeColor: "rgba(0,0,0,0.12)",
                cursor: onClick ? "pointer" : undefined,
                point: {
                    events: {
                        click: function (this: Highcharts.Point) {
                            const idx = this.index;
                            if (onClick && typeof idx === "number" && idx >= 0) onClick(idx);
                        },
                    },
                },
            },
        },
        series: series.map((s) => ({ type: "column" as const, ...s })),
    };
};

/* ============================================================
   3. AREA 3D
   ============================================================ */
export const area3D = (categories: string[], data: number[]): Highcharts.Options => ({
    ...base({
        type: "area",
        options3d: { enabled: true, alpha: 18, beta: 12, depth: 80, viewDistance: 25 },
    }),
    xAxis: { categories, labels: axisLabel, gridLineColor: "rgba(20,38,58,0.06)" },
    yAxis: {
        title: { text: undefined },
        labels: { ...axisLabel, formatter() { return `${Math.round(this.value as number)}h`; } },
        gridLineColor: "rgba(20,38,58,0.06)",
        gridLineDashStyle: "Dash",
    },
    tooltip: { outside: true, valueSuffix: " h" },
    plotOptions: {
        area: {
            colors: PALETTE_3D,
            depth: 50,
            fillOpacity: 0.75,
            lineWidth: 3,
            marker: { enabled: false },
        },
    } as any,
    series: [{ type: "area", name: "OT Hours", data, color: PRIMARY }],
});

/* ============================================================
   4. CYLINDER 3D
   ============================================================ */
export const cylinder3D = (
    categories: string[],
    name: string,
    data: number[],
    opts: { money?: boolean; colors?: string[]; onClick?: Click } = {}
): Highcharts.Options => {
    const fmt = (v: number) => (opts.money ? compact(v) : String(Math.round(v)));
    return {
        ...base(
            { type: "cylinder", options3d: { enabled: true, alpha: 12, beta: 18, depth: 90, viewDistance: 20 } },
            opts.onClick
        ),
        xAxis: { categories, labels: axisLabel, gridLineColor: "rgba(20,38,58,0.06)" },
        yAxis: {
            title: { text: undefined },
            labels: { ...axisLabel, formatter() { return fmt(this.value as number); } },
            gridLineColor: "rgba(20,38,58,0.06)",
        },
        tooltip: {
            outside: true,
            pointFormatter(this: Highcharts.Point) {
                const v = (this.y as number) ?? 0;
                return `<b>${opts.money ? money(v) : `${v} employees`}</b>`;
            },
        },
        plotOptions: {
            cylinder: {
                depth: 45,
                colorByPoint: true,
                colors: opts.colors ?? PALETTE_3D,
                cursor: opts.onClick ? "pointer" : undefined,
                point: {
                    events: {
                        click: function (this: Highcharts.Point) {
                            const idx = this.index;
                            if (opts.onClick && typeof idx === "number" && idx >= 0) opts.onClick(idx);
                        },
                    },
                },
                dataLabels: {
                    enabled: true,
                    inside: true,
                    style: {
                        color: "#fff",
                        fontSize: "10px",
                        fontWeight: "800",
                        textOutline: "1px rgba(0,0,0,0.4)",
                    },
                    formatter: function (this: Highcharts.Point) {
                        return fmt((this.y as number) ?? 0);
                    },
                },
            },
        },
        series: [{ type: "cylinder", name, data }],
    };
};

/* ============================================================
   5. BAR 3D
   ============================================================ */
export const bar3D = (
    items: Item[],
    name: string,
    onClick?: Click,
    opts: { money?: boolean; colors?: string[]; colorBase?: string } = {}
): Highcharts.Options => {
    const max = Math.max(1, ...items.map((i) => i.value));
    const fmt = (v: number) => (opts.money === false ? String(Math.round(v)) : compact(v));
    const fmtTip = (v: number) => (opts.money === false ? String(Math.round(v)) : money(v));

    const palette = opts.colors ?? (opts.colorBase ? [opts.colorBase] : undefined);

    const colorFor = (value: number, idx: number) => {
        if (palette && palette.length > 0) return palette[idx % palette.length];
        const baseColor = "#1e3a8a";
        const t = Math.min(1, value / max);
        return `color-mix(in srgb, ${baseColor} ${Math.round(55 + t * 45)}%, white)`;
    };

    return {
        ...base(
            { type: "column", inverted: true, options3d: { enabled: true, alpha: 18, beta: 14, depth: 50, viewDistance: 25 } },
            onClick
        ),
        xAxis: { categories: items.map((i) => i.label), labels: axisLabel, reversed: true, gridLineColor: "rgba(20,38,58,0.06)" },
        yAxis: {
            title: { text: undefined },
            labels: { ...axisLabel, formatter() { return fmt(this.value as number); } },
            gridLineColor: "rgba(20,38,58,0.06)",
        },
        tooltip: {
            outside: true,
            pointFormatter(this: Highcharts.Point) {
                return `<b>${this.category}</b>: ${fmtTip((this.y as number) ?? 0)}${opts.money === false ? " employees" : ""}`;
            },
        },
        plotOptions: {
            column: {
                depth: 28,
                colorByPoint: true,
                borderWidth: 0,
                edgeWidth: 1,
                edgeColor: "rgba(0,0,0,0.12)",
                cursor: onClick ? "pointer" : undefined,
                point: {
                    events: {
                        click: function (this: Highcharts.Point) {
                            const idx = this.index;
                            if (onClick && typeof idx === "number" && idx >= 0) onClick(idx);
                        },
                    },
                },
                dataLabels: {
                    enabled: true,
                    align: "right",
                    inside: false,
                    style: {
                        color: INK,
                        fontSize: "11px",
                        fontWeight: "700",
                        textOutline: "none",
                    },
                    formatter: function (this: Highcharts.Point) {
                        return fmt((this.y as number) ?? 0);
                    },
                },
            },
        },
        series: [
            {
                type: "column",
                name,
                data: items.map((i, idx) => ({
                    y: i.value,
                    color: colorFor(i.value, idx),
                })),
            },
        ],
    };
};

/* ============================================================
   6. PIE 3D
   ============================================================ */
export const pie3D = (
    items: Item[],
    opts: { donut?: boolean; onClick?: Click; colors?: string[] } = {}
): Highcharts.Options => ({
    ...base({ type: "pie", options3d: { enabled: true, alpha: 45, beta: 0 } }, opts.onClick),
    // legend: { enabled: true, itemStyle: { color: MUTED }, itemHoverStyle: { color: "var(--text-primary)" }, },
    legend: {
        enabled: true,
        layout: "horizontal",
        align: "center",
        verticalAlign: "bottom",
        floating: false,
        padding: 6,
        margin: 12,
        itemDistance: 14,
        itemStyle: {
            color: MUTED,
            fontSize: "11px",
            fontWeight: "500",
        },
        itemHoverStyle: {
            color: "var(--text-primary)",
        },
        symbolWidth: 10,
        symbolHeight: 10,
    },
    tooltip: {
        outside: true,
        pointFormatter(this: Highcharts.Point) {
            return `<b>${this.y}</b> employees (${(this.percentage ?? 0).toFixed(1)}%)`;
        },
    },
    series: [
        {
            type: "pie",
            name: "Employees",
            data: items.map((i) => ({ name: i.label, y: i.value })),
            point: {
                events: {
                    click: function (this: Highcharts.Point) {
                        const idx = this.index;
                        if (opts.onClick && typeof idx === "number" && idx >= 0) opts.onClick(idx);
                    },
                },
            },
        },
    ],
    plotOptions: {
        pie: {
            innerSize: opts.donut ? "55%" : 0,
            depth: 20,
            allowPointSelect: false,
            cursor: "pointer",
            colors: opts.colors ?? PALETTE_3D,
            showInLegend: true,
            borderWidth: 2,
            borderColor: "#ffffff",
            dataLabels: {
                enabled: true,
                distance: 18,
                format: "{point.percentage:.0f}%",
                style: {
                    color: INK,
                    fontSize: "11px",
                    fontWeight: "700",
                    textOutline: "2px rgba(255,255,255,0.9)",
                },
            },
        },
    },
});

/* ============================================================
   7. FUNNEL 3D
   ============================================================ */
export const funnel3D = (
    items: Item[],
    opts: { pyramid?: boolean; onClick?: Click; colors?: string[] } = {}
): Highcharts.Options => {
    const seriesType: "funnel3d" | "pyramid3d" = opts.pyramid ? "pyramid3d" : "funnel3d";
    return {
        ...base(
            { type: seriesType as any, options3d: { enabled: true, alpha: 10, beta: 0, depth: 80, viewDistance: 40 } } as any,
            opts.onClick
        ),
        tooltip: {
            outside: true,
            pointFormatter(this: Highcharts.Point) { return `<b>${money((this.y as number) ?? 0)}</b>`; },
        },
        series: [
            {
                type: seriesType as any,
                name: "Value",
                data: items.map((i) => ({ name: i.label, y: i.value })),
                point: {
                    events: {
                        click: function (this: Highcharts.Point) {
                            const idx = this.index;
                            if (opts.onClick && typeof idx === "number" && idx >= 0) opts.onClick(idx);
                        },
                    },
                },
            } as any,
        ],
        plotOptions: {
            [seriesType]: {
                colors: opts.colors ?? PALETTE_3D,
                width: "85%",
                height: "88%",
                neckWidth: "20%",
                neckHeight: "20%",
                center: ["50%", "52%"],
                cursor: opts.onClick ? "pointer" : undefined,
                borderWidth: 2,
                borderColor: "rgba(255,255,255,0.5)",
                dataLabels: {
                    enabled: true,
                    allowOverlap: true,
                    inside: true,
                    format: "{point.name}: {point.y:,.0f}",
                    style: {
                        color: "#fff",
                        fontSize: "10px",
                        fontWeight: "800",
                        textOutline: "1px rgba(0,0,0,0.4)",
                    },
                },
            },
        } as any,
    };
};

/* ============================================================
   8. SPLINE AREA 3D
   ============================================================ */
export const splineArea3D = (
    categories: string[],
    series: { name: string; data: number[]; color: string }[]
): Highcharts.Options => ({
    ...base({
        type: "areaspline",
        options3d: { enabled: true, alpha: 15, beta: 8, depth: 90, viewDistance: 22 },
    }),
    xAxis: { categories, labels: axisLabel, gridLineColor: "rgba(20,38,58,0.06)" },
    yAxis: {
        title: { text: undefined },
        labels: { ...axisLabel, formatter() { return `${Math.round(this.value as number)}h`; } },
        gridLineColor: "rgba(20,38,58,0.06)",
        gridLineDashStyle: "ShortDash",
    },
    tooltip: { outside: true, shared: true, valueSuffix: " h" },
    plotOptions: {
        areaspline: {
            depth: 65,
            fillOpacity: 0.9,
            lineWidth: 3,
            edgeColor: "#581c87",
            edgeWidth: 2,
            marker: {
                enabled: true,
                radius: 5,
                fillColor: "#e879f9",
                lineColor: "#ffffff",
                lineWidth: 2,
            },
            states: {
                hover: { lineWidthPlus: 1 },
            },
        },
    } as any,
    series: series.map((s) => ({
        type: "areaspline" as const,
        name: s.name,
        data: s.data,

        color: "#a855f7",
        lineColor: "#7e22ce",

        fillColor: {
            linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
            stops: [
                [0, "rgba(217, 70, 239, 0.95)"],
                [0.45, "rgba(168, 85, 247, 0.75)"],
                [1, "rgba(88, 28, 135, 0.25)"],
            ],
        },
    })),
});

/* ============================================================
   9. STACKED BAR 3D
   ============================================================ */
export const stackedBar3D = (
    categories: string[],
    series: { name: string; data: number[]; color: string }[],
    onClick?: Click
): Highcharts.Options => ({
    ...base(
        {
            type: "column",
            options3d: { enabled: true, alpha: 12, beta: 18, depth: 90, viewDistance: 20 },
        },
        onClick
    ),
    // legend: {
    //     enabled: true,
    //     align: "right",
    //     verticalAlign: "top",
    //     itemStyle: { color: MUTED, fontSize: "11px", fontWeight: "500" },
    //     itemHoverStyle: { color: "var(--text-primary)" },
    // },
    legend: {
    enabled: true,
    layout: "horizontal",
    align: "center",
    verticalAlign: "bottom",
    floating: false,
    y: 0,
    padding: 6,
    margin: 12,
    itemDistance: 16,
    itemStyle: {
        color: MUTED,
        fontSize: "11px",
        fontWeight: "500",
    },
    itemHoverStyle: {
        color: "var(--text-primary)",
    },
    symbolWidth: 10,
    symbolHeight: 10,
},
    xAxis: { categories, labels: axisLabel, gridLineColor: "rgba(81, 86, 91, 0.06)" },
    yAxis: {
        title: { text: undefined },
        labels: { ...axisLabel, formatter() { return compact(this.value as number); } },
        gridLineColor: "rgba(81, 86, 91, 0.06)",
    },
    tooltip: {
        outside: true,
        shared: true,
        pointFormatter(this: Highcharts.Point) {
            return `<span style="color:${this.color}">●</span> ${this.series.name}: <b>${money((this.y as number) ?? 0)}</b><br/>`;
        },
    },
    plotOptions: {
        column: {
            depth: 40,
            groupZPadding: 10,
            stacking: "normal",
            borderWidth: 0,
            borderRadius: 3,
            edgeWidth: 1,
            edgeColor: "rgba(0,0,0,0.15)",
            cursor: onClick ? "pointer" : undefined,
            point: {
                events: {
                    click: function (this: Highcharts.Point) {
                        const idx = this.index;
                        if (onClick && typeof idx === "number" && idx >= 0) onClick(idx);
                    },
                },
            },
        },
    },
    series: series.map((s) => ({ type: "column" as const, ...s })),
});

/* ============================================================
   10. SALARY COLUMN 3D
   ============================================================ */
export const salaryColumn3D = (
    categories: string[],
    series: { name: string; data: number[]; color: string }[],
    onClick?: Click
): Highcharts.Options => ({
    ...base(
        {
            type: "column",
            options3d: { enabled: true, alpha: 18, beta: 12, depth: 80, viewDistance: 25 },
        },
        onClick
    ),
    // legend: {
    //     enabled: true,
    //     align: "right",
    //     verticalAlign: "top",
    //     itemStyle: { color: MUTED, fontSize: 11 },
    //     itemHoverStyle: { color: "var(--text-primary)" },
    // },
    legend: {
    enabled: true,
    layout: "horizontal",
    align: "center",
    verticalAlign: "bottom",
    floating: false,
    y: 0,
    padding: 6,
    margin: 12,
    itemDistance: 16,
    itemStyle: {
        color: MUTED,
        fontSize: "11px",
        fontWeight: "500",
    },
    itemHoverStyle: {
        color: "var(--text-primary)",
    },
    symbolWidth: 10,
    symbolHeight: 10,
},
    xAxis: { categories, labels: axisLabel, gridLineColor: "rgba(20,38,58,0.06)" },
    yAxis: {
        title: { text: undefined },
        labels: { ...axisLabel, formatter() { return compact(this.value as number); } },
        gridLineColor: "rgba(20,38,58,0.06)",
    },
    tooltip: {
        outside: true,
        shared: true,
        pointFormatter(this: Highcharts.Point) {
            return `<span style="color:${this.color}">●</span> ${this.series.name}: <b>${money((this.y as number) ?? 0)}</b><br/>`;
        },
    },
    plotOptions: {
        column: {
            depth: 35,
            groupZPadding: 12,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.35)",
            edgeWidth: 1,
            edgeColor: "rgba(0,0,0,0.15)",
            borderRadius: 4,
            cursor: onClick ? "pointer" : undefined,
            point: {
                events: {
                    click: function (this: Highcharts.Point) {
                        const idx = this.index;
                        if (onClick && typeof idx === "number" && idx >= 0) onClick(idx);
                    },
                },
            },
        },
    },
    series: series.map((s) => ({ type: "column" as const, ...s })),
});

/* ============================================================
   11. HEADCOUNT BAR 3D
   ============================================================ */
export const headcountBar3D = (
    items: Item[],
    onClick?: Click,
    opts: { colors?: string[] } = {}
): Highcharts.Options => {
    const colors = opts.colors ?? PALETTE_3D;
    return {
        ...base(
            { type: "column", inverted: true, options3d: { enabled: true, alpha: 14, beta: 16, depth: 55, viewDistance: 25 } },
            onClick
        ),
        xAxis: {
            categories: items.map((i) => i.label),
            labels: axisLabel,
            reversed: true,
            gridLineColor: "rgba(20,38,58,0.06)",
        },
        yAxis: {
            title: { text: undefined },
            labels: { ...axisLabel, formatter() { return String(Math.round(this.value as number)); } },
            gridLineColor: "rgba(20,38,58,0.06)",
        },
        tooltip: {
            outside: true,
            pointFormatter(this: Highcharts.Point) {
                return `<b>${this.category}</b>: ${Math.round((this.y as number) ?? 0)} employees`;
            },
        },
        plotOptions: {
            column: {
                depth: 30,
                colorByPoint: true,
                borderWidth: 0,
                borderRadius: 3,
                edgeWidth: 1,
                edgeColor: "rgba(0,0,0,0.12)",
                cursor: onClick ? "pointer" : undefined,
                point: {
                    events: {
                        click: function (this: Highcharts.Point) {
                            const idx = this.index;
                            if (onClick && typeof idx === "number" && idx >= 0) onClick(idx);
                        },
                    },
                },
                dataLabels: {
                    enabled: true,
                    align: "right",
                    inside: false,
                    style: {
                        color: INK,
                        fontSize: "11px",
                        fontWeight: "700",
                        textOutline: "none",
                    },
                    formatter: function (this: Highcharts.Point) {
                        return String(Math.round((this.y as number) ?? 0));
                    },
                },
            },
        },
        series: [
            {
                type: "column",
                name: "Employees",
                data: items.map((i, idx) => ({ y: i.value, color: colors[idx % colors.length] })),
            },
        ],
    };
};

/* ============================================================
   12. WATERFALL 3D
   ============================================================ */
export const waterfall = (
    categories: string[],
    values: number[],
    onClick?: Click,
    opts: { colors?: string[] } = {}
): Highcharts.Options => {
    const colors = opts.colors ?? PALETTE_3D;
    const sumIndices = new Set<number>();
    values.forEach((_v, i) => {
        if (i === 0 || i === values.length - 1) sumIndices.add(i);
    });
    const netIdx = categories.findIndex((c) => /^net$/i.test(c.trim()));
    if (netIdx >= 0) sumIndices.add(netIdx);

    const data = values.map((v, i) => ({
        y: v,
        color: colors[i % colors.length],
        isSum: sumIndices.has(i),
    }));

    return {
        ...base(
            {
                type: "waterfall",
                options3d: { enabled: true, alpha: 15, beta: 12, depth: 70, viewDistance: 25 },
            },
            onClick
        ),
        xAxis: { categories, labels: axisLabel, gridLineColor: "rgba(20,38,58,0.06)" },
        yAxis: {
            title: { text: undefined },
            labels: { ...axisLabel, formatter() { return compact(this.value as number); } },
            gridLineColor: "rgba(20,38,58,0.06)",
        },
        tooltip: {
            outside: true,
            pointFormatter(this: Highcharts.Point) {
                const p = this as any;
                return `<b>${p.category}</b>: ${money((this.y as number) ?? 0)}${p.isSum ? " (total)" : ""}`;
            },
        },
        plotOptions: {
            waterfall: {
                depth: 30,
                borderWidth: 0,
                borderRadius: 3,
                edgeWidth: 1,
                edgeColor: "rgba(0,0,0,0.15)",
                cursor: onClick ? "pointer" : undefined,
                point: {
                    events: {
                        click: function (this: Highcharts.Point) {
                            const idx = this.index;
                            if (onClick && typeof idx === "number" && idx >= 0) onClick(idx);
                        },
                    },
                },
                dataLabels: {
                    enabled: true,
                    inside: false,
                    style: {
                        color: INK,
                        fontSize: "10px",
                        fontWeight: "700",
                        textOutline: "none",
                    },
                    formatter: function (this: Highcharts.Point) {
                        return compact((this.y as number) ?? 0);
                    },
                },
            },
        } as any,
        series: [{ type: "waterfall", name: "Payroll Cost", data, upColor: "#16a34a", color: "#dc2626" } as any],
    };
};

/* ============================================================
   8b. DUAL-AXIS SPLINE AREA 3D
   Plots hours on the left axis and money on the right axis.
   ============================================================ */
export const splineArea3DDual = (
    categories: string[],
    hours: { name: string; data: number[]; color: string },
    wages: { name: string; data: number[]; color: string }
): Highcharts.Options => ({
    ...base({
        type: "areaspline",
        options3d: { enabled: true, alpha: 15, beta: 8, depth: 90, viewDistance: 22 },
    }),

    xAxis: {
        categories,
        labels: axisLabel,
        gridLineColor: "rgba(20,38,58,0.06)",
    },

    yAxis: [
        {
            // Left axis → OT Hours
            title: { text: undefined },
            labels: {
                ...axisLabel,
                formatter() { return `${Math.round(this.value as number)}h`; },
            },
            gridLineColor: "rgba(20,38,58,0.06)",
            gridLineDashStyle: "ShortDash",
        },
        {
            // Right axis → OT Wages
            title: { text: undefined },
            opposite: true,
            labels: {
                ...axisLabel,
                formatter() { return compact(this.value as number); },
            },
            gridLineWidth: 0,
        },
    ],

    tooltip: {
        outside: true,
        shared: true,
        formatter() {
            const pts = (this.points ?? []) as Highcharts.Point[];
            const head = `<span style="font-weight:700">${this.x}</span><br/>`;
            const rows = pts.map((p) => {
                const isWages = p.series.name.toLowerCase().includes("wage");
                const val = isWages
                    ? money((p.y as number) ?? 0)
                    : `${Math.round((p.y as number) ?? 0)} h`;
                return `<span style="color:${p.color}">●</span> ${p.series.name}: <b>${val}</b>`;
            });
            return head + rows.join("<br/>");
        },
    },

    plotOptions: {
        areaspline: {
            depth: 65,
            fillOpacity: 0.75,
            lineWidth: 3,
            marker: {
                enabled: true,
                radius: 5,
                lineColor: "#ffffff",
                lineWidth: 2,
            },
            states: { hover: { lineWidthPlus: 1 } },
        },
    } as any,

    series: [
        {
            type: "areaspline" as const,
            name: hours.name,
            data: hours.data,
            yAxis: 0,
            color: hours.color,
            fillColor: {
                linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
                stops: [
                    [0, "rgba(42,120,214,0.55)"],
                    [1, "rgba(42,120,214,0.08)"],
                ],
            },
        },
        {
            type: "areaspline" as const,
            name: wages.name,
            data: wages.data,
            yAxis: 1,
            color: wages.color,
            fillColor: {
                linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
                stops: [
                    [0, "rgba(232,93,117,0.45)"],
                    [1, "rgba(232,93,117,0.06)"],
                ],
            },
        },
    ],
});

export const overtimeCombo3D = (
    categories: string[],
    hours: number[],
    wages: number[],
    colors = { hours: "#2a78d6", wages: "#e85d75" }
): Highcharts.Options => ({
    ...base({
        type: "column",
        options3d: { enabled: true, alpha: 15, beta: 12, depth: 70, viewDistance: 25 },
    }),

    xAxis: { categories, labels: axisLabel, gridLineColor: "rgba(20,38,58,0.06)" },

    yAxis: [
        {
            title: { text: undefined },
            labels: { ...axisLabel, formatter() { return `${Math.round(this.value as number)}h`; } },
            gridLineColor: "rgba(20,38,58,0.06)",
        },
        {
            title: { text: undefined },
            opposite: true,
            labels: { ...axisLabel, formatter() { return compact(this.value as number); } },
            gridLineWidth: 0,
        },
    ],

    tooltip: {
        outside: true,
        shared: true,
        formatter() {
            const pts = (this.points ?? []) as Highcharts.Point[];
            const head = `<span style="font-weight:700">${this.x}</span><br/>`;
            return head + pts.map((p) => {
                const isWages = p.series.name.toLowerCase().includes("wage");
                const val = isWages ? money((p.y as number) ?? 0) : `${Math.round((p.y as number) ?? 0)} h`;
                return `<span style="color:${p.color}">●</span> ${p.series.name}: <b>${val}</b>`;
            }).join("<br/>");
        },
    },

    legend: {
        enabled: true,
        layout: "horizontal",
        align: "center",
        verticalAlign: "bottom",
        itemStyle: { color: MUTED, fontSize: "11px", fontWeight: "500" },
        symbolWidth: 10,
        symbolHeight: 10,
    },

    plotOptions: {
        column: {
            depth: 30,
            groupZPadding: 10,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.35)",
            edgeWidth: 1,
            edgeColor: "rgba(0,0,0,0.15)",
            borderRadius: 4,
        },
        spline: {
            lineWidth: 3,
            marker: { enabled: true, radius: 4, lineWidth: 2, lineColor: "#fff" },
        },
    },

    series: [
        { type: "column", name: "OT Hours", data: hours, yAxis: 0, color: colors.hours },
        { type: "spline", name: "OT Wages", data: wages, yAxis: 1, color: colors.wages },
    ],
});

export const overtimeScatter3D = (
    months: { month: string; hours: number; wages: number }[],
    colors = { hours: "#2a78d6", wages: "#e85d75" }
): Highcharts.Options => ({
    ...base({
        type: "scatter",
        options3d: { enabled: true, alpha: 12, beta: 10, depth: 60, viewDistance: 30 },
    }),

    xAxis: {
        title: { text: "OT Hours", style: { color: MUTED, fontSize: "11px" } },
        labels: { ...axisLabel, formatter() { return `${Math.round(this.value as number)}h`; } },
        gridLineColor: "rgba(20,38,58,0.06)",
    },
    yAxis: {
        title: { text: "OT Wages", style: { color: MUTED, fontSize: "11px" } },
        labels: { ...axisLabel, formatter() { return compact(this.value as number); } },
        gridLineColor: "rgba(20,38,58,0.06)",
    },

    tooltip: {
        outside: true,
        formatter() {
            const p = this as any;
            return `<b>${p.point.month}</b><br/>` +
                   `<span style="color:${colors.hours}">●</span> Hours: <b>${Math.round(p.x)} h</b><br/>` +
                   `<span style="color:${colors.wages}">●</span> Wages: <b>${money(p.y)}</b>`;
        },
    },

    legend: { enabled: false },

    plotOptions: {
        scatter: {
            depth: 30,
            marker: { radius: 7, lineWidth: 2, lineColor: "#fff" },
            dataLabels: {
                enabled: true,
                format: "{point.month}",
                style: { color: INK, fontSize: "10px", fontWeight: "700", textOutline: "2px rgba(255,255,255,0.9)" },
                y: -10,
            },
        },
    } as any,

    series: [{
        type: "scatter",
        name: "Months",
        color: colors.hours,
        data: months
            .filter(m => m.hours > 0 || m.wages > 0)
            .map(m => ({ x: m.hours, y: m.wages, month: m.month.slice(0, 3) })),
    }],
});

/* ============================================================
   PF & ESI MONTHLY (employee vs employer)
   ============================================================ */

/* ============================================================
   PF & ESI MONTHLY — TWO COMBO GROUPS
   ============================================================ */
// export const pfEsiMonthly3D = (
//     categories: string[],
//     series: {
//         employeePF: number[];
//         employerPF: number[];
//         employeeESI: number[];
//         employerESI: number[];
//     },
//     opts: {
//         onClick?: Click;
//         colors?: { epf: string; rpf: string; eesi: string; resi: string };
//     } = {}
// ): Highcharts.Options => {
//     const c = opts.colors ?? {
//         epf: "#0d9488",   // Employee PF — teal
//         rpf: "#06b6d4",   // Employer PF — cyan
//         eesi: "#84cc16",  // Employee ESI — lime
//         resi: "#8b5cf6",  // Employer ESI — violet
//     };

//     return {
//         ...base(
//             {
//                 type: "column",
//                 options3d: {
//                     enabled: true,
//                     alpha: 10,
//                     beta: 5,
//                     depth: 70,
//                     viewDistance: 25,
//                 },
//             },
//             opts.onClick
//         ),

//         legend: {
//             enabled: true,
//             layout: "horizontal",
//             align: "center",
//             verticalAlign: "bottom",
//             itemStyle: { color: MUTED, fontSize: "11px", fontWeight: "500" },
//             symbolWidth: 10,
//             symbolHeight: 10,
//         },

//         xAxis: {
//             categories,
//             labels: axisLabel,
//             gridLineColor: "rgba(20,38,58,0.06)",
//         },

//         yAxis: [
//             {
//                 // Left axis → PF
//                 title: { text: "PF", style: { color: c.epf, fontSize: "11px" } },
//                 labels: {
//                     ...axisLabel,
//                     formatter() { return compact(this.value as number); },
//                 },
//                 gridLineColor: "rgba(20,38,58,0.06)",
//             },
//             {
//                 // Right axis → ESI
//                 title: { text: "ESI", style: { color: c.eesi, fontSize: "11px" } },
//                 opposite: true,
//                 labels: {
//                     ...axisLabel,
//                     formatter() { return compact(this.value as number); },
//                 },
//                 gridLineWidth: 0,
//             },
//         ],

//         tooltip: {
//             outside: true,
//             shared: true,
//             formatter() {
//                 const pts = (this.points ?? []) as Highcharts.Point[];
//                 const head = `<span style="font-weight:700">${this.x}</span><br/>`;
//                 return (
//                     head +
//                     pts
//                         .map(
//                             (p) =>
//                                 `<span style="color:${p.color}">●</span> ${p.series.name}: <b>${money(
//                                     (p.y as number) ?? 0
//                                 )}</b>`
//                         )
//                         .join("<br/>")
//                 );
//             },
//         },

//         plotOptions: {
//             column: {
//                 depth: 32,
//                 groupZPadding: 10,
//                 borderWidth: 1,
//                 borderColor: "rgba(255,255,255,0.35)",
//                 edgeWidth: 1,
//                 edgeColor: "rgba(0,0,0,0.15)",
//                 borderRadius: 3,
//                 cursor: opts.onClick ? "pointer" : undefined,
//                 point: {
//                     events: {
//                         click: function (this: Highcharts.Point) {
//                             const idx = this.index;
//                             if (opts.onClick && typeof idx === "number" && idx >= 0) {
//                                 opts.onClick(idx);
//                             }
//                         },
//                     },
//                 },
//             },
//             spline: {
//                 lineWidth: 3,
//                 marker: {
//                     enabled: true,
//                     radius: 4,
//                     lineWidth: 2,
//                     lineColor: "#ffffff",
//                 },
//                 states: { hover: { lineWidthPlus: 1 } },
//             },
//         },

//         series: [
//             // ---- PF group (left axis) ----
//             {
//                 type: "column" as const,
//                 name: "Employee PF",
//                 color: c.epf,
//                 data: series.employeePF,
//                 yAxis: 0,
//                 zIndex: 2,
//             },
//             {
//                 type: "spline" as const,
//                 name: "Employer PF",
//                 color: c.rpf,
//                 data: series.employerPF,
//                 yAxis: 0,
//                 zIndex: 4,
//                 marker: { fillColor: c.rpf },
//             },

//             // ---- ESI group (right axis) ----
//             {
//                 type: "column" as const,
//                 name: "Employee ESI",
//                 color: c.eesi,
//                 data: series.employeeESI,
//                 yAxis: 1,
//                 zIndex: 2,
//             },
//             {
//                 type: "spline" as const,
//                 name: "Employer ESI",
//                 color: c.resi,
//                 data: series.employerESI,
//                 yAxis: 1,
//                 zIndex: 4,
//                 marker: { fillColor: c.resi },
//             },
//         ],
//     };
// };

/* ============================================================
   PF & ESI MONTHLY — STACKED COLUMNS
   • PF  : Employee PF + Employer PF stacked   → left axis
   • ESI : Employee ESI + Employer ESI stacked → right axis
   ============================================================ */
export const pfEsiMonthly3D = (
    categories: string[],
    series: {
        employeePF: number[];
        employerPF: number[];
        employeeESI: number[];
        employerESI: number[];
    },
    opts: {
        onClick?: Click;
        colors?: { epf: string; rpf: string; eesi: string; resi: string };
        /** true = PF stack & ESI stack on separate axes (default);
         *  false = all four stacked on a single axis */
        splitByType?: boolean;
    } = {}
): Highcharts.Options => {
    const c = opts.colors ?? {
        epf: "#0d9488",
        rpf: "#06b6d4",
        eesi: "#84cc16",
        resi: "#8b5cf6",
    };
    const split = opts.splitByType !== false;

    const pfSeries = [
        { type: "column" as const, name: "Employee PF", color: c.epf, data: series.employeePF },
        { type: "column" as const, name: "Employer PF", color: c.rpf, data: series.employerPF },
    ];
    const esiSeries = [
        { type: "column" as const, name: "Employee ESI", color: c.eesi, data: series.employeeESI },
        { type: "column" as const, name: "Employer ESI", color: c.resi, data: series.employerESI },
    ];

    return {
        ...base(
            {
                type: "column",
                options3d: {
                    enabled: true,
                    alpha: 10,
                    beta: 5,
                    depth: 70,
                    viewDistance: 25,
                },
            },
            opts.onClick
        ),

        legend: {
            enabled: true,
            layout: "horizontal",
            align: "center",
            verticalAlign: "bottom",
            itemStyle: { color: MUTED, fontSize: "11px", fontWeight: "500" },
            symbolWidth: 10,
            symbolHeight: 10,
        },

        xAxis: {
            categories,
            labels: axisLabel,
            gridLineColor: "rgba(20,38,58,0.06)",
        },

        yAxis: split
            ? [
                  {
                      // Left axis → PF stack
                      title: { text: "PF", style: { color: c.epf, fontSize: "11px" } },
                      labels: {
                          ...axisLabel,
                          formatter() { return compact(this.value as number); },
                      },
                      gridLineColor: "rgba(20,38,58,0.06)",
                  },
                  {
                      // Right axis → ESI stack
                      title: { text: "ESI", style: { color: c.eesi, fontSize: "11px" } },
                      opposite: true,
                      labels: {
                          ...axisLabel,
                          formatter() { return compact(this.value as number); },
                      },
                      gridLineWidth: 0,
                  },
              ]
            : {
                  title: { text: undefined },
                  labels: {
                      ...axisLabel,
                      formatter() { return compact(this.value as number); },
                  },
                  gridLineColor: "rgba(20,38,58,0.06)",
              },

        tooltip: {
            outside: true,
            shared: true,
            formatter() {
                const pts = (this.points ?? []) as Highcharts.Point[];
                const head = `<span style="font-weight:700">${this.x}</span><br/>`;
                return (
                    head +
                    pts
                        .map(
                            (p) =>
                                `<span style="color:${p.color}">●</span> ${p.series.name}: <b>${money(
                                    (p.y as number) ?? 0
                                )}</b>`
                        )
                        .join("<br/>")
                );
            },
        },

        plotOptions: {
            column: {
                depth: 32,
                groupZPadding: 10,
                stacking: "normal",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.35)",
                edgeWidth: 1,
                edgeColor: "rgba(0,0,0,0.15)",
                borderRadius: 3,
                cursor: opts.onClick ? "pointer" : undefined,
                point: {
                    events: {
                        click: function (this: Highcharts.Point) {
                            const idx = this.index;
                            if (opts.onClick && typeof idx === "number" && idx >= 0) {
                                opts.onClick(idx);
                            }
                        },
                    },
                },
            },
        },

        series: split
            ? [
                  // PF stack → axis 0
                  ...pfSeries.map((s) => ({ ...s, yAxis: 0, stack: "pf" })),
                  // ESI stack → axis 1
                  ...esiSeries.map((s) => ({ ...s, yAxis: 1, stack: "esi" })),
              ]
            : [
                  // Single stack → axis 0
                  ...pfSeries.map((s) => ({ ...s, yAxis: 0, stack: "all" })),
                  ...esiSeries.map((s) => ({ ...s, yAxis: 0, stack: "all" })),
              ],
    };
};


    export const experience3D = (
    items: Item[],
    onClick?: Click,
    colors: string[] = PALETTE_3D
): Highcharts.Options =>
    column3D(
        items.map(i => i.label),
        [{ name: "Employees", color: colors[0],
           data: items.map((i, idx) => ({ y: i.value, color: colors[idx % colors.length] })) }],
        onClick,
        { money: false }
    );

    export const demographicDonut3D = (
    items: Item[],
    opts: { onClick?: Click; colors?: string[]; title?: string } = {}
): Highcharts.Options =>
    pie3D(items, { donut: true, onClick: opts.onClick, colors: opts.colors });

    export const deptStacked3D = (
    categories: string[],
    series: { name: string; data: number[]; color: string }[],
    onClick?: Click
): Highcharts.Options => ({
    ...base(
        { type: "column",
          options3d: { enabled: true, alpha: 14, beta: 16, depth: 60, viewDistance: 25 } },
        onClick
    ),
    legend: {
        enabled: true, layout: "horizontal", align: "center",
        verticalAlign: "bottom",
        itemStyle: { color: MUTED, fontSize: "11px", fontWeight: "500" },
        symbolWidth: 10, symbolHeight: 10,
    },
    xAxis: { categories, labels: axisLabel, gridLineColor: "rgba(20,38,58,0.06)" },
    yAxis: {
        title: { text: undefined },
        labels: { ...axisLabel, formatter() { return String(Math.round(this.value as number)); } },
        gridLineColor: "rgba(20,38,58,0.06)",
    },
    tooltip: {
        outside: true, shared: true,
        pointFormatter(this: Highcharts.Point) {
            return `<span style="color:${this.color}">●</span> ${this.series.name}: <b>${Math.round((this.y as number) ?? 0)}</b><br/>`;
        },
    },
    plotOptions: {
        column: {
            depth: 28, groupZPadding: 10, stacking: "normal",
            borderWidth: 0, borderRadius: 3,
            edgeWidth: 1, edgeColor: "rgba(0,0,0,0.12)",
            cursor: onClick ? "pointer" : undefined,
            point: { events: { click: function (this: Highcharts.Point) {
                const idx = this.index;
                if (onClick && typeof idx === "number" && idx >= 0) onClick(idx);
            } } },
        },
    },
    series: series.map(s => ({ type: "column" as const, ...s })),
});

export const ageBandsByDept3D = (
    rows: { departmentName: string; bands: Record<string, number> }[],
    onClick?: Click
): Highcharts.Options => {
    const bandKeys = ["18-25", "26-35", "36-45", "46-60"];
    const colors = ["#581c87", "#0d9488", "#ec4899", "#eab308"];
    return deptStacked3D(
        rows.map(r => r.departmentName),
        bandKeys.map((k, i) => ({
            name: k,
            color: colors[i],
            data: rows.map(r => r.bands[k] ?? 0),
        })),
        onClick
    );
};

/* ============================================================
   ATTRITION: Exits vs Joinings (grouped 3D columns + net line)
   ============================================================ */
export const attritionMovement3D = (
  categories: string[],
  exits: number[],
  joinings: number[],
  onClick?: (index: number) => void,
  opts?: {
    colors?: { exits?: string; joinings?: string; net?: string };
  }
): Highcharts.Options => {
  const exitColor = opts?.colors?.exits ?? "#e11d48";
  const joinColor = opts?.colors?.joinings ?? "#16a34a";
  const netColor = opts?.colors?.net ?? "#2a78d6";

  const net = categories.map((_, i) => (joinings[i] ?? 0) - (exits[i] ?? 0));

  const options = base(
    {
      type: "column",
      options3d: {
        enabled: true,
        alpha: 12,
        beta: 15,
        depth: 60,
        viewDistance: 25,
      },
    },
    onClick
  );

  return {
    ...options,
    chart: {
      ...options.chart,
      type: "column",
      options3d: {
        enabled: true,
        alpha: 12,
        beta: 15,
        depth: 60,
        viewDistance: 25,
      },
    },
    xAxis: {
      categories,
      labels: axisLabel,
      lineColor: "#e4e3dd",
      tickColor: "#e4e3dd",
    },
    yAxis: {
      title: { text: undefined },
      labels: axisLabel,
      gridLineColor: "#f0efe9",
      allowDecimals: false,
    },
    legend: {
      ...(options.legend as any),
      enabled: true,
    },
    tooltip: {
      ...options.tooltip,
      shared: true,
      formatter: function (this: any) {
        const i = this.points?.[0]?.index ?? this.point?.index ?? 0;
        const rows = [
          `<b>${categories[i]}</b>`,
          `<span style="color:${joinColor}">●</span> Joinings: <b>${joinings[i] ?? 0}</b>`,
          `<span style="color:${exitColor}">●</span> Exits: <b>${exits[i] ?? 0}</b>`,
          `<span style="color:${netColor}">●</span> Net change: <b>${net[i] > 0 ? "+" : ""}${net[i]}</b>`,
        ];
        return rows.join("<br/>");
      },
    },
    plotOptions: {
      ...(options.plotOptions as any),
      column: {
        depth: 40,
        grouping: true,
        groupZPadding: 10,
        borderWidth: 0,
        pointPadding: 0.08,
        groupPadding: 0.12,
      },
    },
    series: [
      {
        type: "column",
        name: "Joinings",
        color: joinColor,
        data: joinings,
      },
      {
        type: "column",
        name: "Exits",
        color: exitColor,
        data: exits,
      },
      {
        type: "spline",
        name: "Net change",
        color: netColor,
        data: net,
        marker: { radius: 4, lineWidth: 2, lineColor: "#ffffff" },
        zIndex: 5,
        // Spline sits "in front" of the 3D columns
        // depth: 0,
      },
    ],
  };
};