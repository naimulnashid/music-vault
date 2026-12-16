import type { Viewport } from "next";

/** The login page keeps the phone's own width; the rest of the app is desktop width. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
