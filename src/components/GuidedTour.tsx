import { useEffect, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { Joyride } from "react-joyride";
import type { EventData, Step, TooltipRenderProps } from "react-joyride";

// Steps whose target is not on screen are dropped before the tour starts, so one
// list serves both the sidebar and the top-bar layouts.
const steps: Step[] = [
    {
        target: "body",
        placement: "center",
        title: "Welcome! Let's take a quick look",
        content:
            "This short tour shows you where the main things are. Press Next to continue, or Skip tour if you would rather explore on your own.",
    },
    {
        target: '[data-tour="menu-toggle"]',
        title: "Open the menu",
        content: "Press this button to show or hide the names of the menu items on the left.",
        placement: "bottom-start",
    },
    {
        target: '[data-tour="sidebar"]',
        title: "Your pages",
        content: "Choose a page here to start working. You only see the pages your role can open.",
        placement: "right",
    },
    {
        target: '[data-tour="nav-menu"]',
        title: "Your pages",
        content: "Choose a page here to start working. You only see the pages your role can open.",
        placement: "bottom",
    },
    {
        target: '[data-tour="global-search"]',
        title: "Search",
        content: "Not sure where something is? Click here, or press Ctrl + P, and type what you need.",
        placement: "bottom",
    },
    {
        target: '[data-tour="notifications"]',
        title: "Notifications",
        content: "Requests waiting for your attention appear here. A red number shows how many there are.",
        placement: "bottom",
    },
    {
        target: '[data-tour="theme-settings"]',
        title: "Light or dark",
        content: "Change the colours of the screen to whatever is comfortable for you.",
        placement: "bottom",
    },
    {
        target: '[data-tour="modules"]',
        title: "More modules",
        content: "Other tools you can use, outside the main menu, are collected here.",
        placement: "bottom",
    },
    {
        target: '[data-tour="account-menu"]',
        title: "Your account",
        content: "Open your profile, switch workspace or sign out from here.",
        placement: "bottom-end",
    },
    {
        target: '[data-tour="start-tour"]',
        title: "Need this again?",
        content: "Press this question mark any time to replay the tour.",
        placement: "bottom",
    },
];

const isOnScreen = (step: Step) => {
    const element = document.querySelector(step.target as string);
    return Boolean(element && element.getClientRects().length > 0);
};

const buttonStyle: CSSProperties = {
    border: "1px solid var(--border-color)",
    borderRadius: 4,
    padding: "7px 14px",
    fontSize: 12,
    // fontWeight: 600,
    color: "var(--text-primary)",
    background: "transparent",
    cursor: "pointer",
    whiteSpace: "nowrap",
};

function TourTooltip({
    index,
    size,
    isLastStep,
    step,
    backProps,
    primaryProps,
    skipProps,
    tooltipProps,
}: TooltipRenderProps) {
    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== "Escape") return;
        event.currentTarget
            .querySelector<HTMLButtonElement>('[data-testid="button-skip"]')
            ?.click();
    };
    const primaryLabel = isLastStep ? "Finish" : "Next";

    return (
        <div
            {...tooltipProps}
            onKeyDown={handleKeyDown}
            aria-labelledby="guided-tour-title"
            aria-describedby="guided-tour-content"
            style={{
                width: 360,
                maxWidth: "calc(100vw - 32px)",
                padding: 20,
                borderRadius: 14,
                textAlign: "left",
                backgroundColor: "var(--bg-primary)",
                border: "1px solid var(--border-color)",
                boxShadow: "0 20px 45px rgba(0, 0, 0, 0.25)",
            }}
        >
            <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                Step {index + 1} of {size}
            </div>
            <h4
                id="guided-tour-title"
                style={{ margin: "4px 0 8px", fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}
            >
                {step.title}
            </h4>
            <div
                id="guided-tour-content"
                style={{ fontSize: 13, lineHeight: 1.6, color: "var(--text-secondary)" }}
            >
                {step.content}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16 }}>
                <button
                    {...skipProps}
                    type="button"
                    data-testid="button-skip"
                    aria-label="Skip tour"
                    title="End the tour (Esc)"
                    style={{ ...buttonStyle, marginRight: "auto" }}
                >
                    Skip tour
                </button>
                {index > 0 && (
                    <button {...backProps} type="button" title={undefined} style={buttonStyle}>
                        Back
                    </button>
                )}
                <button
                    {...primaryProps}
                    type="button"
                    data-testid="button-primary"
                    aria-label={primaryLabel}
                    title={undefined}
                    style={{
                        ...buttonStyle,
                        color: "#ffffff",
                        backgroundColor: "var(--color-primary-dark)",
                        borderColor: "var(--color-primary-dark)",
                    }}
                >
                    {primaryLabel}
                </button>
            </div>
        </div>
    );
}

interface GuidedTourProps {
    run: boolean;
    hasModules: boolean;
    onComplete: (data: EventData) => void;
}

export default function GuidedTour({ run, hasModules, onComplete }: GuidedTourProps) {
    const [visibleSteps, setVisibleSteps] = useState<Step[]>([]);

    useEffect(() => {
        if (!run) return;
        // Wait a frame so the header and menu are laid out before looking for them.
        const frame = requestAnimationFrame(() => {
            setVisibleSteps(
                steps.filter(
                    (step) =>
                        (hasModules || step.target !== '[data-tour="modules"]') && isOnScreen(step),
                ),
            );
        });
        return () => cancelAnimationFrame(frame);
    }, [run, hasModules]);

    if (visibleSteps.length === 0) return null;

    return (
        <Joyride
            steps={visibleSteps}
            run={run}
            continuous
            onEvent={onComplete}
            tooltipComponent={TourTooltip}
            options={{
                arrowColor: "var(--bg-primary)",
                // overlayColor: "rgba(15, 23, 42, 0.65)",
                overlayClickAction: false,
                dismissKeyAction: false,
                blockTargetInteraction: true,
                skipBeacon: true,
                // Every target sits in the fixed header or menu.
                skipScroll: true,
                zIndex: 1500,
                spotlightPadding: 4,
                spotlightRadius: 10,
            }}
        />
    );
}
