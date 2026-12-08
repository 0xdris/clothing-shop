// One layout for every sign-in and sign-up page: header, title, short line, the form,
// and the links to the other option underneath.
import type { ReactNode } from "react";
import { SiteHeader } from "./SiteHeader.tsx";

export function AuthShell({ eyebrow, title, lede, children, alt }: {
  eyebrow?: string;
  title: string;
  lede: ReactNode;
  children: ReactNode;
  alt?: ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      <main className="container auth">
        <div className="auth__card">
          <header className="reveal">
            {eyebrow && <p className="page__eyebrow">{eyebrow}</p>}
            <h1 className="auth__title">{title}</h1>
            <p className="auth__lede">{lede}</p>
          </header>
          <div className="reveal" style={{ ["--delay" as string]: "100ms" }}>
            {children}
          </div>
          {alt && <p className="auth__alt">{alt}</p>}
        </div>
      </main>
    </>
  );
}
