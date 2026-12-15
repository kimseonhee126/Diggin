import { StrictMode } from "react";
import { render } from "@testing-library/react";

export const renderStrict = (ui: React.ReactElement) => render(<StrictMode>{ui}</StrictMode>);
