import type { ReactNode } from "react";

/** Sign-in and password pages: no navigation. */
export default function AdminPublicLayout({ children }: { children: ReactNode }) {
  return <main className="mx-auto max-w-md p-6 pt-20">{children}</main>;
}
