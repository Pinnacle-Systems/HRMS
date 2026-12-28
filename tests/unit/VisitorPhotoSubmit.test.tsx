import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NewVisitorDialog from "../../src/pages/visitor-management/NewVisitorDialog";
import { UIProvider } from "../../src/context/Snackbar";

const get = vi.fn();
const post = vi.fn();
vi.mock("../../src/services/api/api.config", () => ({
  apiService: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));
vi.mock("../../src/components/employees/EmployeeAsyncCombobox", () => ({
  default: ({ onChange }: { onChange: (key: string, employee: unknown) => void }) => (
    <button type="button" onClick={() => onChange("e1", { id: "e1", employeeId: "1043", name: "Host", department: "IT" })}>
      Pick host
    </button>
  ),
}));

// jsdom has no image decoding, canvas or camera, so those browser APIs are stubbed.
const DATA_URL = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ";

beforeEach(() => {
  localStorage.clear();
  get.mockReset().mockResolvedValue({ success: true, data: [] });
  post.mockReset().mockResolvedValue({ success: true });
  vi.stubGlobal("Image", class {
    onload: (() => void) | null = null;
    naturalWidth = 800;
    naturalHeight = 600;
    set src(_: string) {
      queueMicrotask(() => this.onload?.());
    }
  });
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    { fillRect: vi.fn(), drawImage: vi.fn() } as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(DATA_URL);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const checkIn = async () => {
  const user = userEvent.setup();
  render(
    <UIProvider>
      <NewVisitorDialog open onClose={vi.fn()} onSaved={vi.fn()} onCompleted={vi.fn()} />
    </UIProvider>,
  );
  await user.type(screen.getByLabelText(/^Mobile Number/), "8754326554");
  await user.type(screen.getByLabelText(/^Visitor Name/), "Seyon");
  await user.click(screen.getByLabelText(/^ID Proof Type/));
  await user.click(await screen.findByRole("option", { name: "Aadhaar Card" }));
  await user.type(screen.getByLabelText(/^ID Number/), "2132655487");
  await user.click(screen.getByRole("button", { name: "Pick host" }));
  await user.type(screen.getByLabelText(/^Purpose of Visit/), "Talk");
  await user.click(screen.getByRole("button", { name: /check in visitor/i }));
  await screen.findByText("Visitor Photograph");
  return user;
};

const complete = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: /complete visitor registration/i }));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  return post.mock.calls[0][1] as { name: string; photoUrl: string };
};

describe("New Visitor – photo is sent on registration", () => {
  it.each([
    ["a.jpg", "image/jpeg"],
    ["a.jpeg", "image/jpeg"],
    ["a.png", "image/png"],
    ["a.webp", "image/webp"],
  ])("uploaded %s is previewed and posted as a data URL", async (name, type) => {
    const user = await checkIn();
    await user.upload(document.querySelector<HTMLInputElement>('input[type="file"]')!, new File(["x"], name, { type }));
    expect(await screen.findByRole("img", { name: "Visitor" })).toHaveAttribute("src", DATA_URL);
    expect((await complete(user)).photoUrl).toBe(DATA_URL);
  }, 20000);

  it("camera capture is previewed and posted as a data URL", async () => {
    vi.stubGlobal("isSecureContext", true);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [] }) },
    });
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLVideoElement.prototype, "videoWidth", "get").mockReturnValue(640);
    vi.spyOn(HTMLVideoElement.prototype, "videoHeight", "get").mockReturnValue(480);
    const user = await checkIn();
    await user.click(screen.getByRole("button", { name: /start camera/i }));
    await user.click(await screen.findByRole("button", { name: "Capture" }));
    expect(screen.getByRole("img", { name: "Visitor" })).toHaveAttribute("src", DATA_URL);
    expect((await complete(user)).photoUrl).toBe(DATA_URL);
  }, 20000);

  it("camera warning links to the https version of the same page", async () => {
    window.history.pushState({}, "", "/visitor-management?tab=inside");
    await checkIn();
    const link = screen.getByRole("link", { name: "Open the secure (https) address" });
    expect(link).toHaveAttribute("href", `https://${window.location.host}/visitor-management?tab=inside`);
  }, 20000);

  const stubCamera = (getUserMedia: () => Promise<unknown>) => {
    vi.stubGlobal("isSecureContext", true);
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  };

  it.each([
    ["NotAllowedError", /permission denied/],
    ["NotFoundError", /No camera was found/],
    ["NotReadableError", /already in use/],
    ["AbortError", /Could not start the camera/],
  ])("explains a %s from the camera", async (name, message) => {
    stubCamera(vi.fn().mockRejectedValue(Object.assign(new Error(name), { name })));
    const user = await checkIn();
    await user.click(screen.getByRole("button", { name: /start camera/i }));
    expect(await screen.findByText(message)).toBeInTheDocument();
  }, 20000);

  it("switches between front and rear cameras, releasing the previous stream", async () => {
    const stop = vi.fn();
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
    stubCamera(getUserMedia);
    const user = await checkIn();
    await user.click(screen.getByRole("button", { name: /start camera/i }));
    await user.click(await screen.findByRole("button", { name: "Switch Camera" }));
    expect(getUserMedia).toHaveBeenLastCalledWith({ video: { facingMode: "environment" }, audio: false });
    expect(stop).toHaveBeenCalledTimes(1);
  }, 20000);

  it("registration without a photo still posts, with an empty photoUrl", async () => {
    const user = await checkIn();
    const body = await complete(user);
    expect(body).toMatchObject({ name: "Seyon", photoUrl: "" });
  }, 20000);
});
