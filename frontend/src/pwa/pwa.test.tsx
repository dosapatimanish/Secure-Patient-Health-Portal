import { afterEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { OfflineNotice } from "./OfflineNotice";
import { UpdatePrompt } from "./UpdatePrompt";

const update = vi.hoisted(() => vi.fn());
vi.mock("virtual:pwa-register/react", async () => {
  const { useState } = await import("react");
  return {
    useRegisterSW: () => ({
      needRefresh: useState(true),
      updateServiceWorker: update,
    }),
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("offline notice follows the connection", () => {
  const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  render(<OfflineNotice />);
  expect(screen.queryByRole("status")).toBeNull();
  online.mockReturnValue(false);
  act(() => void dispatchEvent(new Event("offline")));
  screen.getByText(/You’re offline/);
});
test("an update waits for the user", () => {
  render(<UpdatePrompt />);
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Update"));
  expect(update).toHaveBeenCalledWith(true);
  fireEvent.click(screen.getByText("Later"));
  expect(screen.queryByRole("status")).toBeNull();
});
