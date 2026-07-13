import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MercavaEmbed } from "@/components/mercava-embed";

const mercavaUrl = "https://themercava.com/app/books/metanav/2180";

describe("MercavaEmbed", () => {
  it("renders an iframe titled for the daf page", () => {
    render(<MercavaEmbed dafRef="Shabbat 2a" mercavaUrl={mercavaUrl} />);

    const frame = screen.getByTitle("Mercava page for Shabbat 2a");

    expect(frame).toHaveAttribute("src", mercavaUrl);
    expect(frame).toHaveClass("mercava-embed-frame");
  });

  it("shows fallback link when forced for deterministic coverage", () => {
    render(
      <MercavaEmbed dafRef="Shabbat 2a" mercavaUrl={mercavaUrl} forceFallback />,
    );

    expect(
      screen.getByRole("link", { name: "Open Shabbat 2a in Mercava" }),
    ).toHaveAttribute("href", mercavaUrl);
  });

  it("shows fallback link after iframe error", () => {
    render(<MercavaEmbed dafRef="Shabbat 2a" mercavaUrl={mercavaUrl} />);

    fireEvent.error(screen.getByTitle("Mercava page for Shabbat 2a"));

    expect(
      screen.getByRole("link", { name: "Open Shabbat 2a in Mercava" }),
    ).toHaveAttribute("href", mercavaUrl);
  });
});
