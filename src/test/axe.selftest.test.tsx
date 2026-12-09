// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { expectNoA11yViolations } from "./axe";

it("the axe helper really fails on broken markup", async () => {
  const { container } = render(
    <div>
      <button type="button" />
      <input type="text" />
    </div>,
  );
  await expect(expectNoA11yViolations(container)).rejects.toThrow(/button-name|label/);
});
